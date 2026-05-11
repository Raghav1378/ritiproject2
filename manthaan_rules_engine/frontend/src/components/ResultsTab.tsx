import React, { useState, useMemo } from 'react'
import { ProcessingSummary, ProcessedRecord } from '../App'

interface ResultsTabProps {
  summary: ProcessingSummary
  records: ProcessedRecord[]
  onExport: () => void
}

export default function ResultsTab({ summary, records, onExport }: ResultsTabProps) {
  const [sortBy, setSortBy] = useState<keyof ProcessedRecord>('id')
  const [filterStatus, setFilterStatus] = useState<string>('ALL')

  const sortedAndFiltered = useMemo(() => {
    let filtered = records

    if (filterStatus !== 'ALL') {
      filtered = filtered.filter(r => r.status === filterStatus)
    }

    return filtered.sort((a, b) => {
      const aVal = a[sortBy]
      const bVal = b[sortBy]
      
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return aVal - bVal
      }
      return String(aVal).localeCompare(String(bVal))
    })
  }, [records, sortBy, filterStatus])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACCEPT':
        return 'bg-green-100 text-green-800'
      case 'REVIEW':
        return 'bg-yellow-100 text-yellow-800'
      case 'REJECT':
        return 'bg-red-100 text-red-800'
      case 'FUNDED':
        return 'bg-blue-100 text-blue-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div>
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8">
        <div className="card text-center bg-white shadow-sm">
          <div className="text-3xl font-black text-gray-800">{summary.total}</div>
          <div className="text-gray-600 text-xs font-bold uppercase mt-1">Total</div>
        </div>
        <div className="card text-center bg-green-50 border-green-100 shadow-sm">
          <div className="text-3xl font-black text-green-600">{summary.accept}</div>
          <div className="text-green-700 text-xs font-bold uppercase mt-1">Accepted</div>
        </div>
        <div className="card text-center bg-blue-50 border-blue-100 shadow-sm">
          <div className="text-3xl font-black text-blue-600">{summary.funded}</div>
          <div className="text-blue-700 text-xs font-bold uppercase mt-1">Funded</div>
        </div>
        <div className="card text-center bg-yellow-50 border-yellow-100 shadow-sm">
          <div className="text-3xl font-black text-yellow-600">{summary.review}</div>
          <div className="text-yellow-700 text-xs font-bold uppercase mt-1">Review</div>
        </div>
        <div className="card text-center bg-red-50 border-red-100 shadow-sm">
          <div className="text-3xl font-black text-red-600">{summary.reject}</div>
          <div className="text-red-700 text-xs font-bold uppercase mt-1">Rejected</div>
        </div>
        <div className="card text-center bg-purple-50 border-purple-100 shadow-sm">
          <div className="text-3xl font-black text-purple-600">{summary.fastTrack || 0}</div>
          <div className="text-purple-700 text-xs font-bold uppercase mt-1 flex items-center justify-center gap-1">⚡ Fast-Track</div>
        </div>
      </div>

      {/* Controls */}
      <div className="card mb-6 flex flex-wrap gap-4 items-center">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Filter by Status:</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Records</option>
            <option value="ACCEPT">Accepted</option>
            <option value="REVIEW">In Review</option>
            <option value="REJECT">Rejected</option>
            <option value="FUNDED">Funded</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as keyof ProcessedRecord)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="id">ID</option>
            <option value="gp">GP</option>
            <option value="item">Item</option>
            <option value="priority">Priority</option>
            <option value="status">Status</option>
          </select>
        </div>

        <button
          onClick={onExport}
          className="ml-auto px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
        >
          📥 Download CSV
        </button>
      </div>

      {/* Results Table */}
      <div className="card">
        <h2 className="text-xl font-bold text-gray-800 mb-4">
          Processing Results ({sortedAndFiltered.length} records)
        </h2>
        
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>GP</th>
                <th>Item</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Code</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {sortedAndFiltered.map((record) => (
                <tr key={record.id} className="hover:bg-gray-50">
                  <td className="font-mono text-sm">{record.id}</td>
                  <td className="font-medium">{record.gp}</td>
                  <td className="text-sm">{record.item}</td>
                  <td className="text-center">{record.priority}</td>
                  <td>
                    <span className={`status-badge inline-block px-3 py-1 rounded-full text-sm font-semibold status-${record.status.toLowerCase()}`}>
                      {record.status}
                    </span>
                  </td>
                  <td className="font-mono text-xs text-gray-600">{record.code}</td>
                  <td className="text-sm text-gray-700 max-w-xs truncate" title={record.reason}>
                    {record.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {sortedAndFiltered.length === 0 && (
          <div className="text-center py-8 text-gray-600">
            No records match the selected filters
          </div>
        )}
      </div>
    </div>
  )
}
