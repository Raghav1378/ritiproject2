import React, { useState } from 'react'
import axios from 'axios'
import UploadTab from './components/UploadTab'
import ResultsTab from './components/ResultsTab'
import GPAggregationTab from './components/GPAggregationTab'
import CNIRankingTab from './components/CNIRankingTab'

const API_BASE_URL = 'http://localhost:8000'

type Tab = 'upload' | 'results' | 'gp' | 'cni'

export interface ProcessingSummary {
  accept: number
  review: number
  reject: number
  funded: number
  fastTrack?: number
  total: number
}

export interface ProcessedRecord {
  id: number
  gp: string
  item: string
  priority: number
  qty_2030: number
  status: string
  code: string
  reason: string
}

export interface GPSummaryRecord {
  gp_name: string
  total_aspirations: number
  accept_count: number
  review_count: number
  reject_count: number
  funded_count: number
  rule_reviews: Record<string, number>
  rule_rejects: Record<string, number>
}

export interface CNIRecord {
  gp_name: string
  total_aspirations: number
  cni_score: number
  weighted_cni: number
  band: string
  recommendation: string
  zone_flags?: {
    is_desert: boolean
    is_tribal: boolean
    is_urban: boolean
  }
}

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('upload')
  const [isLoading, setIsLoading] = useState(false)
  const [summary, setSummary] = useState<ProcessingSummary | null>(null)
  const [results, setResults] = useState<ProcessedRecord[]>([])
  const [gpSummary, setGpSummary] = useState<GPSummaryRecord[]>([])
  const [cniRanking, setCniRanking] = useState<CNIRecord[]>([])
  const [cniSummary, setCniSummary] = useState<Record<string, number>>({})

  const handleUpload = async (file: File) => {
    try {
      setIsLoading(true)
      const formData = new FormData()
      formData.append('file', file)

      const response = await axios.post(`${API_BASE_URL}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      setSummary(response.data.summary)
      
      // Automatically load results
      const resultsResponse = await axios.get(`${API_BASE_URL}/results?limit=100`)
      setResults(resultsResponse.data.records)

      // Load GP summary
      const gpResponse = await axios.get(`${API_BASE_URL}/gp-summary`)
      setGpSummary(gpResponse.data.gp_summary)

      // Load CNI ranking
      const cniResponse = await axios.get(`${API_BASE_URL}/cni-ranking`)
      setCniRanking(cniResponse.data.cni_ranking)
      setCniSummary(cniResponse.data.band_summary)

      setActiveTab('results')
    } catch (error) {
      console.error('Upload failed:', error)
      alert('Failed to upload file. Make sure the backend is running on http://localhost:8000')
    } finally {
      setIsLoading(false)
    }
  }

  const handleExportCSV = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/export-csv`, {
        responseType: 'blob'
      })
      
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', 'manthaan_results.csv')
      document.body.appendChild(link)
      link.click()
      link.parentElement?.removeChild(link)
    } catch (error) {
      console.error('Export failed:', error)
      alert('Failed to export CSV')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            Manthaan OS Rules Engine Portal
          </h1>
          <p className="text-gray-600">
            Aspiration Processing & CNI Ranking System
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-6 flex-wrap">
          <button
            onClick={() => setActiveTab('upload')}
            className={`tab-button ${activeTab === 'upload' ? 'active' : 'inactive'}`}
          >
            📤 Upload & Process
          </button>
          <button
            onClick={() => setActiveTab('results')}
            className={`tab-button ${activeTab === 'results' ? 'active' : 'inactive'}`}
            disabled={!summary}
          >
            📊 Results
          </button>
          <button
            onClick={() => setActiveTab('gp')}
            className={`tab-button ${activeTab === 'gp' ? 'active' : 'inactive'}`}
            disabled={!summary}
          >
            🏘️ GP Aggregation
          </button>
          <button
            onClick={() => setActiveTab('cni')}
            className={`tab-button ${activeTab === 'cni' ? 'active' : 'inactive'}`}
            disabled={!summary}
          >
            📈 CNI Ranking
          </button>
        </div>

        {/* Tab Content */}
        <div>
          {activeTab === 'upload' && (
            <UploadTab isLoading={isLoading} onUpload={handleUpload} />
          )}
          {activeTab === 'results' && summary && (
            <ResultsTab 
              summary={summary} 
              records={results}
              onExport={handleExportCSV}
            />
          )}
          {activeTab === 'gp' && gpSummary.length > 0 && (
            <GPAggregationTab gpSummary={gpSummary} />
          )}
          {activeTab === 'cni' && (
            <CNIRankingTab cniRanking={cniRanking} bandSummary={cniSummary} />
          )}
        </div>
      </div>
    </div>
  )
}

export default App
