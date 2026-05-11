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
      { name: 'HIGH', value: bandSummary.HIGH || 0, color: '#10b981' },
      { name: 'MEDIUM', value: bandSummary.MEDIUM || 0, color: '#f59e0b' },
      { name: 'LOW', value: bandSummary.LOW || 0, color: '#ef4444' }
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
      case 'HIGH':
        return 'bg-green-50 border-l-4 border-green-500 text-green-800'
      case 'MEDIUM':
        return 'bg-yellow-50 border-l-4 border-yellow-500 text-yellow-800'
      case 'LOW':
        return 'bg-red-50 border-l-4 border-red-500 text-red-800'
      default:
        return 'bg-gray-50 border-l-4 border-gray-500 text-gray-800'
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card text-center">
          <div className="text-3xl font-bold text-green-600">{bandSummary.HIGH || 0}</div>
          <div className="text-gray-600 text-sm mt-1">HIGH Band</div>
          <div className="text-xs text-green-600 mt-2 font-semibold">Ready for Implementation</div>
        </div>
        <div className="card text-center">
          <div className="text-3xl font-bold text-yellow-600">{bandSummary.MEDIUM || 0}</div>
          <div className="text-gray-600 text-sm mt-1">MEDIUM Band</div>
          <div className="text-xs text-yellow-600 mt-2 font-semibold">Needs Review</div>
        </div>
        <div className="card text-center">
          <div className="text-3xl font-bold text-red-600">{bandSummary.LOW || 0}</div>
          <div className="text-gray-600 text-sm mt-1">LOW Band</div>
          <div className="text-xs text-red-600 mt-2 font-semibold">Significant Revision</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Band Distribution */}
        <div className="card">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Band Distribution</h3>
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
          <h3 className="text-xl font-bold text-gray-800 mb-4">CNI Score Distribution</h3>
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
        <h2 className="text-2xl font-bold text-gray-800 mb-6">CNI Ranking & Recommendations</h2>
        
        <div className="table-container mb-6">
          <table className="table w-full">
            <thead>
              <tr>
                <th>GP Name</th>
                <th>Total Aspirations</th>
                <th>Base CNI Score</th>
                <th>Weighted CNI Score</th>
                <th>Band Status</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((gp, idx) => (
                <tr key={`${gp.gp_name}-${idx}`}>
                  <td className="font-semibold">{gp.gp_name}</td>
                  <td className="text-center">{gp.total_aspirations}</td>
                  <td className="text-center">{gp.cni_score.toFixed(2)}%</td>
                  <td className="text-center font-semibold text-blue-600">{gp.weighted_cni.toFixed(2)}%</td>
                  <td>
                    <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                      gp.band === 'HIGH' ? 'bg-green-100 text-green-800' :
                      gp.band === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {gp.band}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recommendations by Band */}
        <div className="mt-8">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Recommendations</h3>
          <div className="space-y-4">
            {sorted.slice(0, 10).map((gp, i) => (
              <div key={`${gp.gp_name}-${i}`} className={`p-4 rounded-lg ${getRecommendationColor(gp.band)}`}>
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-lg">{gp.gp_name}</h4>
                    <p className="text-sm mt-1">{gp.recommendation}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{gp.weighted_cni.toFixed(1)}%</div>
                    <div className="text-xs mt-1">CNI Index</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Items */}
      <div className="card bg-blue-50 border border-blue-200">
        <h3 className="text-lg font-bold text-blue-900 mb-4">Action Items</h3>
        <ul className="space-y-2 text-blue-800">
          <li className="flex items-start">
            <span className="mr-3 font-bold">•</span>
            <span><strong>HIGH Band:</strong> Prioritize for immediate implementation. These GPs have high approval rates and are ready to move forward.</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3 font-bold">•</span>
            <span><strong>MEDIUM Band:</strong> Schedule review meetings. Address flagged aspirations and clarify scheme details before proceeding.</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3 font-bold">•</span>
            <span><strong>LOW Band:</strong> Conduct detailed audits. Investigate rejection causes, revisit GIS data, and consider budget restructuring.</span>
          </li>
        </ul>
      </div>
    </div>
  )
}
