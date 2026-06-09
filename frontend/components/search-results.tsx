'use client'

import React from 'react'
import { FileText, Image as ImageIcon, FileSpreadsheet, Code, FileArchive, Search, AlertCircle } from 'lucide-react'
import { useSearchStore } from '@/store/use-search-store'
import { useSearchQueries } from '@/hooks/use-search-queries'

// Helper to format file size
export const formatBytes = (bytes: number, decimals = 2) => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

// Icon mapper for file extension
export const getFileIcon = (ext: string) => {
  const extension = ext.toLowerCase().replace('.', '')
  if (['pdf'].includes(extension)) {
    return <FileText className="w-6 h-6 text-rose-500" />
  }
  if (['docx', 'doc', 'txt', 'md'].includes(extension)) {
    return <FileText className="w-6 h-6 text-blue-500" />
  }
  if (['xlsx', 'xls', 'csv'].includes(extension)) {
    return <FileSpreadsheet className="w-6 h-6 text-emerald-500" />
  }
  if (['pptx', 'ppt'].includes(extension)) {
    return <FileText className="w-6 h-6 text-orange-500" />
  }
  if (['png', 'jpg', 'jpeg', 'tiff', 'bmp'].includes(extension)) {
    return <ImageIcon className="w-6 h-6 text-violet-500" />
  }
  if (['py', 'java', 'cpp', 'js', 'ts', 'json', 'xml', 'html'].includes(extension)) {
    return <Code className="w-6 h-6 text-amber-500" />
  }
  return <FileArchive className="w-6 h-6 text-zinc-500" />
}

export default function SearchResults() {
  const { results, selectedResult, setSelectedResult } = useSearchStore()
  const { searchMutation } = useSearchQueries()

  // Format relevance score for user output (Cross-Encoder score or fused RRF)
  const formatScore = (score: number) => {
    // Cross-Encoder scores range normally between -10 and 10. Map to percentage or show raw
    if (score > 1.0) {
      // It's likely a Cross-Encoder logit. Let's output a relative match score representation
      // We can map logit to a percentage using sigmoid, or just display raw logit.
      // Sigmoid: 1 / (1 + exp(-x))
      const pct = Math.round((1 / (1 + Math.exp(-score))) * 100)
      return `${pct}% Match`
    }
    // RRF score
    return `${Math.round(score * 100)} Relevance`
  }

  if (searchMutation.isPending) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="w-10 h-10 border-3 border-indigo-500/20 border-t-indigo-500 dark:border-cyan-500/20 dark:border-t-cyan-400 rounded-full animate-spin" />
        <span className="text-slate-500 dark:text-slate-400 text-sm font-medium animate-pulse">Running semantic search algorithms...</span>
      </div>
    )
  }

  if (searchMutation.isError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 border border-rose-200 dark:border-rose-900/30 bg-rose-50/50 dark:bg-rose-950/10 rounded-2xl p-6 text-center">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <span className="text-rose-800 dark:text-rose-200 font-bold">Search failed to execute.</span>
        <span className="text-slate-500 dark:text-slate-400 text-xs mt-1">{searchMutation.error.message}</span>
      </div>
    )
  }

  if (searchMutation.isSuccess && results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Search className="w-10 h-10 text-slate-400 dark:text-slate-600 mb-3" />
        <span className="text-slate-800 dark:text-slate-350 font-bold text-lg">No matching files found</span>
        <span className="text-slate-500 text-sm mt-1 max-w-sm">
          We couldn&apos;t find any file containing concepts similar to your query. Try broadening your keywords.
        </span>
      </div>
    )
  }

  if (!searchMutation.isSuccess && results.length === 0) {
    // Initial welcome state
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="relative mb-6">
          <div className="absolute -inset-1 bg-gradient-to-tr from-indigo-500 to-cyan-500 rounded-full blur-md opacity-20 dark:opacity-30" />
          <div className="relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-full shadow-lg shadow-indigo-500/5">
            <Search className="w-8 h-8 text-indigo-500 dark:text-cyan-400" />
          </div>
        </div>
        <span className="text-slate-800 dark:text-slate-100 font-bold text-xl">Local AI Search Active</span>
        <span className="text-slate-500 text-sm mt-2 max-w-md leading-relaxed">
          Type a descriptive search sentence to find files based on conceptual meaning, 
          synonyms, and contextual matches, fully locally.
        </span>
      </div>
    )
  }

  return (
    <div className="flex-1 space-y-4 pr-2 overflow-y-auto max-h-[calc(100vh-280px)] scrollbar-thin">
      <div className="flex items-center justify-between text-xs text-slate-500 px-2 font-semibold select-none">
        <span>Found {results.length} relevant file chunks</span>
        <span>Click to preview</span>
      </div>

      <div className="space-y-3">
        {results.map((item) => {
          const isSelected = selectedResult?.file_id === item.file_id && selectedResult?.chunk_index === item.chunk_index
          
          return (
            <div
              key={`${item.file_id}-${item.chunk_index}`}
              onClick={() => setSelectedResult(item)}
              className={`group flex items-start gap-4 p-4 border rounded-2xl cursor-pointer transition-all duration-300 ${
                isSelected
                  ? 'bg-indigo-500/5 dark:bg-cyan-500/5 border-indigo-500/80 dark:border-cyan-400/80 shadow-lg shadow-indigo-500/5 dark:shadow-cyan-950/10'
                  : 'bg-white/60 dark:bg-slate-900/25 border-slate-200 dark:border-slate-800/80 hover:bg-slate-50/50 dark:hover:bg-slate-900/45 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {/* File Icon Container */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 rounded-xl group-hover:scale-105 transition-transform duration-300">
                {getFileIcon(item.extension)}
              </div>

              {/* Text Info */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-semibold text-slate-800 dark:text-slate-200 truncate text-sm md:text-base group-hover:text-indigo-600 dark:group-hover:text-cyan-400 transition-colors">
                    {item.filename}
                  </h3>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-bold shrink-0 transition-colors ${
                    isSelected ? 'bg-indigo-500/10 text-indigo-700 dark:bg-cyan-400/15 dark:text-cyan-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}>
                    {formatScore(item.score)}
                  </span>
                </div>

                {/* Filepath */}
                <p className="text-xs text-slate-400 dark:text-slate-500 truncate font-mono">
                  {item.filepath}
                </p>

                {/* Extracted snippet */}
                <p className="text-xs md:text-sm text-slate-600 dark:text-slate-350 line-clamp-2 leading-relaxed bg-slate-50 dark:bg-slate-950/40 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-800/60 mt-2 italic">
                  &quot;...{item.passage.trim()}...&quot;
                </p>

                {/* Metadata badges */}
                <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] text-slate-400 dark:text-slate-500 font-semibold select-none">
                  <span>Size: {formatBytes(item.size)}</span>
                  <span>•</span>
                  <span>Modified: {new Date(item.modified_at).toLocaleDateString()}</span>
                  <span>•</span>
                  <span>Chunk: {item.chunk_index + 1}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
