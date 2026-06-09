'use client'

import React, { useState } from 'react'
import { HardDrive, Files, Layers, Folder, RefreshCw, Database } from 'lucide-react'
import { useSearchStore } from '@/store/use-search-store'
import { useSearchQueries } from '@/hooks/use-search-queries'
import { formatBytes } from './search-results'

export default function Dashboard() {
  const { stats } = useSearchStore()
  const { triggerScanMutation, configQuery, updateFolderMutation } = useSearchQueries()
  
  const [folderInput, setFolderInput] = useState('')
  const [isEditingFolder, setIsEditingFolder] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Sync state when configQuery returns data
  React.useEffect(() => {
    if (configQuery.data) {
      setFolderInput(configQuery.data.monitored_dir)
    }
  }, [configQuery.data])

  const handleUpdateFolder = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    
    if (!folderInput.trim()) return

    updateFolderMutation.mutate(folderInput, {
      onSuccess: () => {
        setIsEditingFolder(false)
        setSuccessMessage('Monitored directory updated. New index created.')
        setTimeout(() => setSuccessMessage(''), 5000)
      },
      onError: (err: Error) => {
        setErrorMessage(err.message || 'Failed to update folder')
      }
    })
  }

  const handleManualScan = () => {
    triggerScanMutation.mutate()
  }

  // Format the date helper
  const formatLastIndexTime = (timeStr: string | null) => {
    if (!timeStr) return 'Never'
    return new Date(timeStr).toLocaleString()
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-8 animate-in fade-in duration-300">
      
      {/* Configuration Bar */}
      <div className="bg-white/70 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100 flex items-center gap-2 select-none">
              <Folder className="w-5 h-5 text-indigo-500 dark:text-cyan-400" />
              Monitored Local Directory
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm">
              The engine indexes and watches all supported documents inside this folder path recursively.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={handleManualScan}
              disabled={triggerScanMutation.isPending || stats?.indexing_status === 'indexing'}
              className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-slate-200 dark:border-slate-800 py-2 px-4 rounded-xl text-sm font-semibold transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${(triggerScanMutation.isPending || stats?.indexing_status === 'indexing') ? 'animate-spin' : ''}`} />
              <span>Scan Directory Now</span>
            </button>
          </div>
        </div>

        {/* Directory Form */}
        <form onSubmit={handleUpdateFolder} className="space-y-3">
          <div className="flex flex-col md:flex-row gap-2">
            <input
              type="text"
              value={folderInput}
              disabled={!isEditingFolder || updateFolderMutation.isPending}
              onChange={(e) => setFolderInput(e.target.value)}
              className="flex-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-150 placeholder-slate-400 dark:placeholder-slate-600 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:bg-slate-50 dark:disabled:bg-slate-900/40 text-sm rounded-xl py-2.5 px-4 focus:ring-1 focus:ring-indigo-500 dark:focus:ring-cyan-400 focus:outline-none transition-all"
              placeholder="e.g. C:\Users\YourName\Documents"
            />
            
            {isEditingFolder ? (
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={updateFolderMutation.isPending}
                  className="bg-indigo-600 hover:bg-indigo-500 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-bold text-sm py-2.5 px-5 rounded-xl transition-colors shrink-0"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingFolder(false)
                    if (configQuery.data) setFolderInput(configQuery.data.monitored_dir)
                  }}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-sm py-2.5 px-5 rounded-xl transition-colors shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingFolder(true)}
                className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-350 hover:text-slate-950 dark:hover:text-white font-semibold text-sm py-2.5 px-5 rounded-xl transition-colors shrink-0"
              >
                Change Path
              </button>
            )}
          </div>
          
          {successMessage && <p className="text-emerald-600 dark:text-emerald-400 text-xs font-bold">{successMessage}</p>}
          {errorMessage && <p className="text-rose-600 dark:text-rose-400 text-xs font-bold">{errorMessage}</p>}
          {isEditingFolder && (
            <p className="text-amber-600 dark:text-amber-400/80 text-xs font-medium">
              ⚠️ Changing directory will completely wipe all current vector database indexes and start a fresh ingestion.
            </p>
          )}
        </form>
      </div>

      {/* Grid of Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Files Card */}
        <div className="relative overflow-hidden bg-white/70 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800/85 border-t-2 border-t-blue-500 dark:border-t-blue-400 p-6 rounded-2xl shadow-xl space-y-4 hover:scale-[1.02] transition-transform duration-300">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider">Indexed Files</span>
            <div className="bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-2 rounded-lg text-blue-500 dark:text-blue-400">
              <Files className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="space-y-1">
            <h4 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">{stats?.indexed_files_count ?? 0}</h4>
            <p className="text-slate-400 dark:text-slate-500 text-xs">Unique local documents indexed</p>
          </div>
        </div>

        {/* Chunks Card */}
        <div className="relative overflow-hidden bg-white/70 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800/85 border-t-2 border-t-indigo-500 dark:border-t-indigo-400 p-6 rounded-2xl shadow-xl space-y-4 hover:scale-[1.02] transition-transform duration-300">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider">Total Chunks</span>
            <div className="bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-2 rounded-lg text-indigo-500 dark:text-indigo-400">
              <Layers className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="space-y-1">
            <h4 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">{stats?.total_chunks_count ?? 0}</h4>
            <p className="text-slate-400 dark:text-slate-500 text-xs">Token chunks generated</p>
          </div>
        </div>

        {/* Vectors Card */}
        <div className="relative overflow-hidden bg-white/70 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800/85 border-t-2 border-t-cyan-500 dark:border-t-cyan-400 p-6 rounded-2xl shadow-xl space-y-4 hover:scale-[1.02] transition-transform duration-300">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider">Vector Count</span>
            <div className="bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-2 rounded-lg text-cyan-500 dark:text-cyan-400">
              <Database className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="space-y-1">
            <h4 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">{stats?.vector_count ?? 0}</h4>
            <p className="text-slate-400 dark:text-slate-500 text-xs">FAISS vector store items</p>
          </div>
        </div>

        {/* Disk Storage Card */}
        <div className="relative overflow-hidden bg-white/70 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800/85 border-t-2 border-t-emerald-500 dark:border-t-emerald-400 p-6 rounded-2xl shadow-xl space-y-4 hover:scale-[1.02] transition-transform duration-300">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider">Storage Usage</span>
            <div className="bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-2 rounded-lg text-emerald-500 dark:text-emerald-400">
              <HardDrive className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="space-y-1">
            <h4 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">
              {formatBytes(stats?.storage_usage_bytes ?? 0)}
            </h4>
            <p className="text-slate-400 dark:text-slate-500 text-xs">Total parsed document size</p>
          </div>
        </div>

      </div>

      {/* Engine Status Bar */}
      <div className="bg-slate-100/30 dark:bg-slate-900/15 border border-slate-200 dark:border-slate-800/60 rounded-2xl p-6 shadow-xl grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="flex items-center gap-3">
          <div className="relative flex">
            {stats?.indexing_status === 'indexing' ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75 animate-ping-slow"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-cyan-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 animate-pulse duration-[2000ms]"></span>
            )}
          </div>
          <div className="space-y-0.5">
            <span className="text-slate-400 dark:text-slate-500 text-[10px] block font-extrabold uppercase tracking-wider">Engine Status</span>
            <span className="text-slate-800 dark:text-slate-100 font-semibold text-sm capitalize">
              {stats?.indexing_status === 'indexing' ? 'Indexing files...' : 'System Idle'}
            </span>
          </div>
        </div>

        <div className="space-y-0.5 md:border-l border-slate-200 dark:border-slate-800/80 md:pl-6">
          <span className="text-slate-400 dark:text-slate-500 text-[10px] block font-extrabold uppercase tracking-wider">Last Index Time</span>
          <span className="text-slate-700 dark:text-slate-300 font-bold text-sm">
            {formatLastIndexTime(stats?.last_index_time ?? null)}
          </span>
        </div>

        <div className="space-y-0.5 md:border-l border-slate-200 dark:border-slate-800/80 md:pl-6">
          <span className="text-slate-400 dark:text-slate-500 text-[10px] block font-extrabold uppercase tracking-wider">AI Architectures</span>
          <span className="text-slate-700 dark:text-slate-300 text-xs block truncate font-mono select-all">
            Embedder: {configQuery.data?.embedding_model || 'Loading...'}
          </span>
          <span className="text-slate-700 dark:text-slate-300 text-xs block truncate font-mono select-all">
            Reranker: {configQuery.data?.rerank_model || 'Loading...'}
          </span>
        </div>
      </div>

    </div>
  )
}
