'use client'

import React, { useState } from 'react'
import { X, FolderOpen, ExternalLink, Copy, Check, Info } from 'lucide-react'
import { useSearchStore } from '@/store/use-search-store'
import { getFileIcon, formatBytes } from './search-results'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'

export default function PreviewPanel() {
  const { selectedResult, setSelectedResult, query } = useSearchStore()
  const [copied, setCopied] = useState(false)
  const [isOpeningFile, setIsOpeningFile] = useState(false)
  const [isOpeningFolder, setIsOpeningFolder] = useState(false)

  if (!selectedResult) {
    return (
      <div className="hidden lg:flex flex-col items-center justify-center w-[450px] border-l border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/10 p-6 text-center text-slate-400 select-none">
        <Info className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
        <p className="text-xs max-w-[280px] leading-relaxed">Select a file from results to inspect matching passage details and open its location.</p>
      </div>
    )
  }

  const handleCopyPath = () => {
    navigator.clipboard.writeText(selectedResult.filepath)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleOpenFile = async () => {
    setIsOpeningFile(true)
    try {
      const res = await fetch(`${API_BASE}/files/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filepath: selectedResult.filepath }),
      })
      if (!res.ok) throw new Error('Failed to open file')
    } catch {
      alert('Error opening file: Make sure file exists at this path.')
    } finally {
      setIsOpeningFile(false)
    }
  }

  const handleOpenFolder = async () => {
    setIsOpeningFolder(true)
    try {
      const res = await fetch(`${API_BASE}/files/open-folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filepath: selectedResult.filepath }),
      })
      if (!res.ok) throw new Error('Failed to open folder')
    } catch {
      alert('Error opening folder: Make sure directory exists.')
    } finally {
      setIsOpeningFolder(false)
    }
  }

  // Highlight keywords in text passage
  const renderHighlightedPassage = (text: string, searchQuery: string) => {
    if (!searchQuery.trim()) return <span>{text}</span>
    
    // Split search query into search tokens (ignoring short words)
    const tokens = searchQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2)
      
    if (tokens.length === 0) return <span>{text}</span>
    
    // Escape regex characters
    const escapedTokens = tokens.map((t) => t.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'))
    const regex = new RegExp(`(${escapedTokens.join('|')})`, 'gi')
    
    const parts = text.split(regex)
    
    return (
      <>
        {parts.map((part, i) =>
          regex.test(part) ? (
            <mark key={i} className="bg-indigo-500/10 text-indigo-700 dark:bg-cyan-500/10 dark:text-cyan-300 border-b-2 border-indigo-500 dark:border-cyan-400 font-semibold px-0.5 rounded-sm">
               {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </>
    )
  }

  return (
    <div className="flex flex-col w-full lg:w-[450px] border-l border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl h-[calc(100vh-140px)] animate-in slide-in-from-right duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 select-none">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm tracking-tight">Passage Detail</h3>
        <button
          onClick={() => setSelectedResult(null)}
          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content Container */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        
        {/* File Details card */}
        <div className="flex items-start gap-4 bg-slate-50 dark:bg-slate-900/20 p-4 border border-slate-200 dark:border-slate-800/80 rounded-2xl">
          <div className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 rounded-xl">
            {getFileIcon(selectedResult.extension)}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-slate-800 dark:text-slate-150 truncate text-sm md:text-base">{selectedResult.filename}</h4>
            <p className="text-slate-400 dark:text-slate-500 text-[10px] uppercase tracking-wider font-extrabold mt-0.5">
              {selectedResult.extension} document
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleOpenFile}
            disabled={isOpeningFile}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold text-xs py-2.5 px-4 rounded-xl shadow-lg shadow-indigo-500/10 dark:shadow-cyan-950/10 transition-colors disabled:opacity-50"
          >
            {isOpeningFile ? (
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white dark:border-slate-950/30 dark:border-t-slate-950 rounded-full animate-spin" />
            ) : (
              <ExternalLink className="w-3.5 h-3.5" />
            )}
            <span>Open File</span>
          </button>
          
          <button
            onClick={handleOpenFolder}
            disabled={isOpeningFolder}
            className="flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-xs py-2.5 px-4 rounded-xl transition-colors disabled:opacity-50"
          >
            {isOpeningFolder ? (
              <div className="w-3.5 h-3.5 border-2 border-slate-500/30 border-t-slate-600 dark:border-t-slate-300 rounded-full animate-spin" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5" />
            )}
            <span>Open Location</span>
          </button>
        </div>

        {/* Path Display */}
        <div className="space-y-2">
          <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider block">Filepath</span>
          <div className="flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 gap-2">
            <p className="text-xs text-slate-600 dark:text-slate-400 font-mono break-all flex-1">{selectedResult.filepath}</p>
            <button
              onClick={handleCopyPath}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white transition-all duration-200 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Text Match Segment */}
        <div className="space-y-2">
          <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider block">Matching Segment</span>
          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-900 rounded-xl p-4 min-h-[150px] shadow-inner">
            <p className="text-xs md:text-sm text-slate-700 dark:text-slate-300 leading-relaxed italic whitespace-pre-wrap">
              {renderHighlightedPassage(selectedResult.passage, query)}
            </p>
          </div>
        </div>

        {/* Metadata Details List */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span className="text-slate-400 dark:text-slate-500 text-[10px] font-extrabold uppercase tracking-wider block">Metadata Summary</span>
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-100/30 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-200 dark:border-slate-800/50">
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">File Size</span>
              <span className="text-slate-700 dark:text-slate-300 font-bold mt-0.5 block">{formatBytes(selectedResult.size)}</span>
            </div>
            <div className="bg-slate-100/30 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-200 dark:border-slate-800/50">
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Last Modified</span>
              <span className="text-slate-700 dark:text-slate-300 font-bold mt-0.5 block">
                {new Date(selectedResult.modified_at).toLocaleDateString()}
              </span>
            </div>
            <div className="bg-slate-100/30 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-200 dark:border-slate-800/50">
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Chunk Segment</span>
              <span className="text-slate-700 dark:text-slate-300 font-bold mt-0.5 block">{selectedResult.chunk_index + 1}</span>
            </div>
            <div className="bg-slate-100/30 dark:bg-slate-900/10 p-3 rounded-xl border border-slate-200 dark:border-slate-800/50">
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Similarity Score</span>
              <span className="text-slate-700 dark:text-slate-300 font-bold mt-0.5 block font-mono">{selectedResult.score.toFixed(4)}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
