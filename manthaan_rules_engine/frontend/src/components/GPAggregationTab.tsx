import React, { useState, useMemo } from 'react'
import { GPSummaryRecord } from '../App'

interface GPAggregationTabProps {
  gpSummary: GPSummaryRecord[]
}

export default function GPAggregationTab({ gpSummary }: GPAggregationTabProps) {
  const [expandedGp, setExpandedGp] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<'name' | 'total' | 'accept'>('total')

  const sorted = useMemo(() => {
    return [...gpSummary].sort((a, b) => {
      if (sortBy === 'name') {
        return a.gp_name.localeCompare(b.gp_name)
      } else if (sortBy === 'total') {
        return b.total_aspirations - a.total_aspirations
      } else {
        const aRate = (a.accept_count + a.funded_count) / a.total_aspirations
        const bRate = (b.accept_count + b.funded_count) / b.total_aspirations
        return bRate - aRate
      }
    })
  }, [gpSummary, sortBy])

  return (
    <div className="card">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">GP-Level Aggregation</h2>

      {/* Sort Controls */}
      <div className="mb-6">
        <label className="block text-sm font-semibold text-gray-700 mb-2">Sort by:</label>
        <div className="flex gap-3">
          <button
            onClick={() => setSortBy('total')}
            className={`px-4 py-2 rounded-lg transition ${sortBy === 'total' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            Total Aspirations
          </button>
          <button
            onClick={() => setSortBy('accept')}
            className={`px-4 py-2 rounded-lg transition ${sortBy === 'accept' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            Acceptance Rate
          </button>
          <button
            onClick={() => setSortBy('name')}
            className={`px-4 py-2 rounded-lg transition ${sortBy === 'name' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            GP Name (A-Z)
          </button>
        </div>
      </div>

      {/* Summary Statistics */}
      <div className="mb-6 grid grid-cols-4 gap-4">
        <div className="bg-blue-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600">Total GPs</div>
          <div className="text-2xl font-bold text-blue-600">{sorted.length}</div>
        </div>
        <div className="bg-green-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600">Avg Acceptance</div>
          <div className="text-2xl font-bold text-green-600">
            {sorted.length > 0
              ? ((sorted.reduce((sum, gp) => sum + (gp.accept_count + gp.funded_count), 0) / 
                  sorted.reduce((sum, gp) => sum + gp.total_aspirations, 0)) * 100).toFixed(1) + '%'
              : '0%'}
          </div>
        </div>
        <div className="bg-yellow-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600">Avg Review Rate</div>
          <div className="text-2xl font-bold text-yellow-600">
            {sorted.length > 0
              ? ((sorted.reduce((sum, gp) => sum + gp.review_count, 0) / 
                  sorted.reduce((sum, gp) => sum + gp.total_aspirations, 0)) * 100).toFixed(1) + '%'
              : '0%'}
          </div>
        </div>
        <div className="bg-red-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600">Avg Reject Rate</div>
          <div className="text-2xl font-bold text-red-600">
            {sorted.length > 0
              ? ((sorted.reduce((sum, gp) => sum + gp.reject_count, 0) / 
                  sorted.reduce((sum, gp) => sum + gp.total_aspirations, 0)) * 100).toFixed(1) + '%'
              : '0%'}
          </div>
        </div>
      </div>

      {/* GP Table */}
      <div className="table-container">
        <table className="table w-full">
          <thead>
            <tr>
              <th></th>
              <th>GP Name</th>
              <th>Total</th>
              <th>Accept</th>
              <th>Review</th>
              <th>Reject</th>
              <th>Funded</th>
              <th>Acceptance Rate</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((gp) => {
              const isExpanded = expandedGp === gp.gp_name
              const acceptanceRate = (((gp.accept_count + gp.funded_count) / gp.total_aspirations) * 100).toFixed(1)
              
              return (
                <React.Fragment key={gp.gp_name}>
                  <tr 
                    className="cursor-pointer hover:bg-blue-50"
                    onClick={() => setExpandedGp(isExpanded ? null : gp.gp_name)}
                  >
                    <td className="text-center text-lg">{isExpanded ? '▼' : '▶'}</td>
                    <td className="font-semibold">{gp.gp_name}</td>
                    <td className="font-semibold text-gray-700">{gp.total_aspirations}</td>
                    <td className="text-green-600 font-semibold">{gp.accept_count}</td>
                    <td className="text-yellow-600 font-semibold">{gp.review_count}</td>
                    <td className="text-red-600 font-semibold">{gp.reject_count}</td>
                    <td className="text-blue-600 font-semibold">{gp.funded_count}</td>
                    <td className="font-semibold">{acceptanceRate}%</td>
                  </tr>
                  
                  {isExpanded && (
                    <tr>
                      <td colSpan={8}>
                        <div className="bg-gray-50 p-6 space-y-6">
                          {/* Review Breakdown */}
                          {Object.keys(gp.rule_reviews).length > 0 && (
                            <div>
                              <h4 className="font-semibold text-gray-800 mb-3">Review Breakdown by Rule:</h4>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {Object.entries(gp.rule_reviews).map(([rule, count]) => (
                                  <div key={rule} className="bg-yellow-100 p-3 rounded-lg">
                                    <div className="text-sm font-mono text-yellow-800">{rule}</div>
                                    <div className="text-lg font-bold text-yellow-600">{count}</div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Reject Breakdown */}
                          {Object.keys(gp.rule_rejects).length > 0 && (
                            <div>
                              <h4 className="font-semibold text-gray-800 mb-3">Reject Breakdown by Rule:</h4>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {Object.entries(gp.rule_rejects).map(([rule, count]) => (
                                  <div key={rule} className="bg-red-100 p-3 rounded-lg">
                                    <div className="text-sm font-mono text-red-800">{rule}</div>
                                    <div className="text-lg font-bold text-red-600">{count}</div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {Object.keys(gp.rule_reviews).length === 0 && Object.keys(gp.rule_rejects).length === 0 && (
                            <div className="text-gray-600">No reviews or rejections for this GP</div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
