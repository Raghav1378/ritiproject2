import React, { useRef } from 'react'

interface UploadTabProps {
  isLoading: boolean
  onUpload: (file: File) => void
}

export default function UploadTab({ isLoading, onUpload }: UploadTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.name.endsWith('.csv')) {
      onUpload(file)
    } else {
      alert('Please select a valid CSV file')
    }
  }

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="card max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Upload CSV Data</h2>
      
      <div className="mb-6">
        <p className="text-gray-600 mb-4">
          Upload your aspirations CSV file to process all records through the 8-rule validation engine.
        </p>
        
        <div className="expected-columns bg-blue-50 p-4 rounded-lg mb-6">
          <h3 className="font-semibold text-gray-800 mb-2">Expected CSV Columns:</h3>
          <div className="grid grid-cols-2 gap-2 text-sm text-gray-700">
            <div>• जिला (district)</div>
            <div>• ब्लॉक (block)</div>
            <div>• ग्राम पंचायत (gp)</div>
            <div>• सब-इंडिकेटर्स (item)</div>
            <div>• प्राथमिकता स्तर (priority)</div>
            <div>• 2030 (qty_2030)</div>
            <div>• 2030-35 (qty_2035)</div>
            <div>• 2035-47 (qty_2047)</div>
            <div>• वित्तीय स्वीकृति (funded)</div>
            <div>• योजना का नाम (scheme)</div>
            <div>• अक्षांश मान (lat)</div>
            <div>• देशांतर मान (lng)</div>
          </div>
        </div>
      </div>

      <div className="upload-area border-2 border-dashed border-blue-300 rounded-lg p-12 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition"
        onClick={handleClick}>
        <div className="text-5xl mb-4">📁</div>
        <h3 className="text-xl font-semibold text-gray-800 mb-2">
          Drag and drop your CSV file here
        </h3>
        <p className="text-gray-600 mb-4">or click to browse</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileSelect}
          className="hidden"
          disabled={isLoading}
        />
        <p className="text-sm text-gray-500">Supports: CSV files</p>
      </div>

      {isLoading && (
        <div className="mt-6 text-center">
          <div className="inline-block">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
          <p className="text-gray-600 mt-4">Processing records through rules engine...</p>
        </div>
      )}

      <div className="mt-8 bg-gray-50 p-4 rounded-lg">
        <h3 className="font-semibold text-gray-800 mb-2">Processing Flow:</h3>
        <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
          <li>Upload CSV file</li>
          <li>Validate data integrity (R1)</li>
          <li>Check GIS coordinates (R2)</li>
          <li>Verify population baseline (R3)</li>
          <li>Validate scheme availability (R4)</li>
          <li>Check priority consistency (R5)</li>
          <li>Validate budget threshold (R6)</li>
          <li>Detect duplicates (R7)</li>
          <li>Apply critical sector fast-track (R8)</li>
          <li>Generate final status for each record</li>
        </ol>
      </div>
    </div>
  )
}
