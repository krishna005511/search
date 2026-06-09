'use client'

import React, { useState } from 'react'
import { Filter, Calendar, HardDrive, Folder, RotateCcw } from 'lucide-react'
import { useSearchStore } from '@/store/use-search-store'

const FILE_TYPES = [
  { label: 'PDF', ext: ['pdf'] },
  { label: 'Word', ext: ['docx', 'doc'] },
  { label: 'Excel', ext: ['xlsx', 'xls'] },
  { label: 'PowerPoint', ext: ['pptx', 'ppt'] },
  { label: 'Images', ext: ['png', 'jpg', 'jpeg', 'tiff', 'bmp'] },
  { label: 'Code', ext: ['py', 'java', 'cpp', 'js', 'ts'] },
  { label: 'Data', ext: ['csv', 'json', 'xml'] },
  { label: 'Text/MD', ext: ['txt', 'md'] },
]

export default function FilterPanel() {
  const { filters, setFilters, resetFilters } = useSearchStore()
  const [isOpen, setIsOpen] = useState(false)

  const toggleFileType = (exts: string[]) => {
    // If all extensions in exts are already in filters, remove them. Otherwise add them.
    const exists = exts.every((e) => filters.file_types.includes(e))
    let newTypes = [...filters.file_types]
    
    if (exists) {
      newTypes = newTypes.filter((t) => !exts.includes(t))
    } else {
      newTypes = [...new Set([...newTypes, ...exts])]
    }
    
    setFilters({ file_types: newTypes })
  }

  const setDatePreset = (days: number | null) => {
    if (days === null) {
      setFilters({ date_start: null, date_end: null })
      return
    }
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - days)
    setFilters({ 
      date_start: start.toISOString(), 
      date_end: end.toISOString() 
    })
  }

  const setSizePreset = (min: number | null, max: number | null) => {
    setFilters({ min_size: min, max_size: max })
  }

  const activeFiltersCount = 
    filters.file_types.length + 
    (filters.date_start ? 1 : 0) + 
    (filters.min_size || filters.max_size ? 1 : 0) + 
    (filters.folder_scope ? 1 : 0)

  return (
    <div className="w-full max-w-4xl mx-auto mb-6 bg-white/60 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-xl transition-all duration-300">
      {/* Header Toggle */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/20 transition-colors select-none"
      >
        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-350 font-semibold text-sm">
          <Filter className="w-4.5 h-4.5 text-indigo-500 dark:text-cyan-400" />
          <span>Filters</span>
          {activeFiltersCount > 0 && (
            <span className="bg-indigo-600 dark:bg-cyan-500 text-white text-[11px] px-2 py-0.5 rounded-full font-bold">
              {activeFiltersCount} active
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-4">
          {activeFiltersCount > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                resetFilters()
              }}
              className="flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors font-medium"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
          <span className="text-slate-400 dark:text-slate-500 text-xs font-medium">
            {isOpen ? 'Collapse' : 'Expand'}
          </span>
        </div>
      </div>

      {/* Expandable Filter Grid */}
      {isOpen && (
        <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/10 grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-top-2 duration-200">
          
          {/* File Types */}
          <div className="space-y-3">
            <span className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider block">File Formats</span>
            <div className="flex flex-wrap gap-2">
              {FILE_TYPES.map((type) => {
                const isActive = type.ext.every((e) => filters.file_types.includes(e))
                return (
                  <button
                    key={type.label}
                    onClick={() => toggleFileType(type.ext)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all duration-200 ${
                      isActive 
                        ? 'bg-indigo-500/10 border-indigo-500/80 text-indigo-700 dark:bg-cyan-500/10 dark:border-cyan-400/80 dark:text-cyan-300 shadow-md shadow-indigo-500/5' 
                        : 'bg-slate-100/60 dark:bg-slate-800 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {type.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Date Range Presets */}
          <div className="space-y-3">
            <span className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
              Last Modified
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Anytime', value: null },
                { label: 'Past 24h', value: 1 },
                { label: 'Past 7 days', value: 7 },
                { label: 'Past 30 days', value: 30 },
              ].map((preset) => {
                const isSelected = preset.value === null 
                  ? !filters.date_start 
                  : (filters.date_start && preset.value !== null)
                
                return (
                  <button
                    key={preset.label}
                    onClick={() => setDatePreset(preset.value)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                      isSelected
                        ? 'bg-indigo-500/10 border-indigo-500/80 text-indigo-700 dark:bg-cyan-500/10 dark:border-cyan-400/80 dark:text-cyan-300'
                        : 'bg-slate-100/60 dark:bg-slate-800 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* File Size Presets */}
          <div className="space-y-3">
            <span className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
              File Size
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Any size', min: null, max: null },
                { label: '< 1 MB', min: 0, max: 1024 * 1024 },
                { label: '1 - 10 MB', min: 1024 * 1024, max: 10 * 1024 * 1024 },
                { label: '> 10 MB', min: 10 * 1024 * 1024, max: 1024 * 1024 * 1024 },
              ].map((preset) => {
                const isSelected = filters.min_size === preset.min && filters.max_size === preset.max
                return (
                  <button
                    key={preset.label}
                    onClick={() => setSizePreset(preset.min, preset.max)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                      isSelected
                        ? 'bg-indigo-500/10 border-indigo-500/80 text-indigo-700 dark:bg-cyan-500/10 dark:border-cyan-400/80 dark:text-cyan-300'
                        : 'bg-slate-100/60 dark:bg-slate-800 border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Folder Scope Restriction */}
          <div className="space-y-3">
            <span className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
              Folder Scope
            </span>
            <input
              type="text"
              value={filters.folder_scope || ''}
              onChange={(e) => setFilters({ folder_scope: e.target.value || null })}
              placeholder="Filter by subfolder (e.g. 'documents/finance')"
              className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl py-2 px-3 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:ring-1 focus:ring-indigo-500 dark:focus:ring-cyan-400 focus:outline-none transition-all text-xs"
            />
          </div>

        </div>
      )}
    </div>
  )
}
