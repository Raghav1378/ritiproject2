import React, { useMemo } from 'react'
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { CNIRecord } from '../App'

interface CNIRankingTabProps {
  cniRanking: CNIRecord[]
  bandSummary: Record<string, number>
}

export default function CNIRankingTab({ cniRanking, bandSummary }: CNIRankingTabProps) {
  const sorted = useMemo(() => {
    return [...cniRanking].sort((a, b) => b.weighted_cni - a.weighted_cni)
  }, [cniRanking])

  const bandData = useMemo(() => {
    return [
      { name: 'CRITICAL', value: bandSummary.CRITICAL || 0, color: '#ef4444' },
      { name: 'MODERATE', value: bandSummary.MODERATE || 0, color: '#f59e0b' },
      { name: 'ON TRACK', value: bandSummary["ON TRACK"] || 0, color: '#10b981' }
    ]
  }, [bandSummary])

  const cniDistribution = useMemo(() => {
    const bins = [
      { range: '0-20', count: 0 },
      { range: '20-40', count: 0 },
      { range: '40-60', count: 0 },
      { range: '60-80', count: 0 },
      { range: '80-100', count: 0 }
    ]

    cniRanking.forEach(gp => {
      const score = gp.weighted_cni
      if (score < 20) bins[0].count++
      else if (score < 40) bins[1].count++
      else if (score < 60) bins[2].count++
      else if (score < 80) bins[3].count++
      else bins[4].count++
    })

    return bins
  }, [cniRanking])

  const getRecommendationColor = (band: string) => {
    switch (band) {
      case 'CRITICAL':
        return 'bg-red-50 border-l-4 border-red-500 text-red-800'
      case 'MODERATE':
        return 'bg-yellow-50 border-l-4 border-yellow-500 text-yellow-800'
      case 'ON TRACK':
        return 'bg-green-50 border-l-4 border-green-500 text-green-800'
      default:
        return 'bg-gray-50 border-l-4 border-gray-500 text-gray-800'
    }
  }

  if (!cniRanking || cniRanking.length === 0) {
    return (
      <div className="card text-center py-16">
        <div className="text-5xl mb-4">📊</div>
        <h3 className="text-xl font-bold text-gray-800">No Ranking Data Generated</h3>
        <p className="text-gray-600 mt-2 max-w-md mx-auto">
          CNI rankings require at least one "ACCEPTED" or "FUNDED" aspiration record. 
          Please check your filtered rules list to ensure records are passing validation.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card text-center">
          <div className="text-3xl font-bold text-red-600">{bandSummary.CRITICAL || 0}</div>
          <div className="text-gray-600 text-sm mt-1">CRITICAL Band</div>
          <div className="text-xs text-red-600 mt-2 font-semibold">Requires Urgent Planning</div>
        </div>
        <div className="card text-center">
          <div className="text-3xl font-bold text-yellow-600">{bandSummary.MODERATE || 0}</div>
          <div className="text-gray-600 text-sm mt-1">MODERATE Band</div>
          <div className="text-xs text-yellow-600 mt-2 font-semibold">Needs Consolidation</div>
        </div>
        <div className="card text-center">
          <div className="text-3xl font-bold text-green-600">{bandSummary["ON TRACK"] || 0}</div>
          <div className="text-gray-600 text-sm mt-1">ON TRACK Band</div>
          <div className="text-xs text-green-600 mt-2 font-semibold">Baseline Met</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Band Distribution */}
        <div className="card">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Need-Based Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={bandData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {bandData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* CNI Score Distribution */}
        <div className="card">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Score Range Matrix</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={cniDistribution}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CNI Ranking Table */}
      <div className="card">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">CNI Ranking (Version 2 Weighting)</h2>
        
        <div className="table-container mb-6">
          <table className="table w-full">
            <thead>
              <tr>
                <th>GP Name</th>
                <th>Total Aspirations</th>
                <th>Unweighted Base</th>
                <th>Weighted CNI (Final)</th>
                <th>Band Status</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((gp, idx) => (
                <tr key={`${gp.gp_name}-${idx}`}>
                  <td className="font-semibold">
                    <div className="flex items-center gap-2">
                      <span>{gp.gp_name}</span>
                      {gp.zone_flags?.is_desert && <span className="px-1.5 py-0.5 text-[10px] font-bold bg-orange-100 text-orange-700 rounded">🌵 DESERT</span>}
                      {gp.zone_flags?.is_tribal && <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded">🛡️ TRIBAL</span>}
                      {gp.zone_flags?.is_urban && <span className="px-1.5 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-700 rounded">🏙️ URBAN</span>}
                    </div>
                  </td>
                  <td className="text-center">{gp.total_aspirations}</td>
                  <td className="text-center">{gp.cni_score.toFixed(2)}</td>
                  <td className="text-center font-bold text-blue-600">{gp.weighted_cni.toFixed(2)}</td>
                  <td>
                    <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${
                      gp.band === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                      gp.band === 'MODERATE' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {gp.band}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recommendations */}
        <div className="mt-8">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Top Need Recommendations</h3>
          <div className="space-y-4">
            {sorted.slice(0, 10).map((gp, i) => (
              <div key={`${gp.gp_name}-${i}`} className={`p-4 rounded-lg ${getRecommendationColor(gp.band)}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-lg">{gp.gp_name}</h4>
                    <p className="text-sm mt-1 font-medium">{gp.recommendation}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black">{gp.weighted_cni.toFixed(1)}</div>
                    <div className="text-xs mt-1 uppercase tracking-widest">Score</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Intelligence Output Note */}
      <div className="card bg-indigo-50 border border-indigo-200">
        <h3 className="text-lg font-bold text-indigo-900 mb-4">Intelligence Layer Note</h3>
        <ul className="space-y-2 text-indigo-800">
          <li className="flex items-start">
            <span className="mr-3 font-bold">•</span>
            <span><strong>CRITICAL Band:</strong> Higher scores signify greater deficits in core weight sectors (Water, Health, Education).</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3 font-bold">•</span>
            <span><strong>MODERATE Band:</strong> Baseline infrastructure met, but sectoral imbalance exists.</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3 font-bold">•</span>
            <span><strong>ON TRACK Band:</strong> Low deficit indicators. Target high-level economic multipliers here.</span>
          </li>
        </ul>
      </div>
    </div>
  )
}
