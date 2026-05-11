const express = require('express');
const router = express.Router();
const db = require('../db/queries');
const { v4: uuidv4 } = require('uuid');

// POST /api/talk-to-data
router.post('/', async (req, res) => {
  try {
    const { question, session_id, filters } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const sessionId = session_id || uuidv4();

    // Build context from database
    const context = buildContext(filters || {});

    // Check if context is empty
    if (!context.summary || context.summary.total_gps === 0) {
      return res.json({
        no_context: true,
        answer: 'Manthaan AI does not have data context for this query. Please check your filters or upload aspiration data for this region.',
        session_id: sessionId
      });
    }

    // Build system prompt
    const systemPrompt = buildSystemPrompt(context);

    // Call Gemini API
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const result = await model.generateContent({
      systemInstruction: systemPrompt,
      contents: [{ role: 'user', parts: [{ text: question }] }]
    });

    const answer = result.response.text();

    // Save to chat history
    db.saveChatMessage(sessionId, 'user', question, context);
    db.saveChatMessage(sessionId, 'assistant', answer, {});

    res.json({
      answer,
      session_id: sessionId,
      no_context: false,
      context_applied: Object.keys(filters || {}).length > 0
    });
  } catch (error) {
    console.error('Error in talk-to-data:', error);
    
    if (error.message && error.message.includes('GEMINI_API_KEY')) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY not configured. Set it in .env file.',
        no_context: true
      });
    }

    res.status(500).json({
      error: 'Failed to process query: ' + error.message,
      no_context: false
    });
  }
});

function buildContext(filters = {}) {
  const summary = db.getSummaryStats(filters);
  const topCriticalGPs = db.getTopCriticalGPs(filters, 5);
  const districtBreakdown = db.getDistrictBreakdown(filters);
  const waterStats = db.getWaterStats(filters);
  const healthStats = db.getHealthStats(filters);
  const aspirationStats = db.getAspirationStats(filters);
  const zoneBreakdown = db.getZoneBreakdown(filters);

  return {
    summary,
    top_critical_gps: topCriticalGPs,
    district_breakdown: districtBreakdown,
    water_stats: waterStats,
    health_stats: healthStats,
    aspiration_stats: aspirationStats,
    zone_breakdown: zoneBreakdown,
    filters_applied: filters
  };
}

function buildSystemPrompt(context) {
  return `You are Manthaan AI, planning intelligence engine for Viksit Rajasthan @ 2047, built by Aasvaa Innovation Labs.

LIVE DATABASE CONTEXT (${new Date().toLocaleDateString('en-IN')}):
Total GPs in scope: ${context.summary?.total_gps || 0}
Average CNI Score: ${(context.summary?.avg_cni || 0).toFixed(1)}
Critical GPs (CNI 70+): ${context.summary?.critical_count || 0}
Moderate GPs (CNI 40-69): ${context.summary?.moderate_count || 0}
On Track GPs (CNI <40): ${context.summary?.on_track_count || 0}
Total Population: ${context.summary?.total_population || 0}

Top 5 Critical GPs: ${context.top_critical_gps?.slice(0, 5).map(g => `${g.gp_eng} (${g.district_eng}, CNI: ${(g.cni_score || 0).toFixed(1)})`).join(' | ')}

District CNI Rankings (Top 5): ${context.district_breakdown?.slice(0, 5).map(d => `${d.district}: ${(d.avg_cni || 0).toFixed(1)} avg CNI, ${d.gp_count} GPs`).join(' | ')}

Water Access: ${(context.water_stats?.avg_fhtc || 0).toFixed(1)}% avg FHTC coverage | ${context.water_stats?.total_handpumps || 0} handpumps | ${context.water_stats?.total_tubewells || 0} tubewells

Health Infrastructure: ${context.health_stats?.phc_count || 0} PHCs | ${context.health_stats?.chc_count || 0} CHCs | ${context.health_stats?.total_sam || 0} SAM children | ${context.health_stats?.total_anemic || 0} anemic pregnant women

Aspiration Data: ${context.aspiration_stats?.total || 0} records | ${context.aspiration_stats?.funded_count || 0} funded | ${context.aspiration_stats?.rejected_count || 0} rejected | Total budget Rs ${((context.aspiration_stats?.total_budget_rs || 0) / 10000000).toFixed(0)} Crore

Zone Breakdown: ${context.zone_breakdown?.map(z => `${z.zone}: ${z.gp_count} GPs, avg CNI ${(z.avg_cni || 0).toFixed(1)}`).join(' | ')}

STRICT RULES:
1. Answer ONLY using the data context above. Do NOT hallucinate statistics not present here.
2. Respond in the SAME LANGUAGE as the user's question (Hindi or English).
3. Cite specific numbers from the context. If a number is not in the context, say "data not available in current scope".
4. Keep response under 200 words unless the question explicitly asks for a detailed breakdown.
5. End with ONE specific actionable recommendation for a government planning officer.
6. Do NOT use markdown bold (**) or long dashes. Use plain text or simple line breaks.
7. If the question is about a specific GP/district not covered in the context, say "Manthaan AI does not have sufficient context for [entity]. Please apply the relevant filter or upload data."`;
}

module.exports = router;
