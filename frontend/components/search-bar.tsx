'use client'

import React, { useEffect, useRef } from 'react'
import { Search, X, Sparkles } from 'lucide-react'
import { useSearchStore } from '@/store/use-search-store'
import { useSearchQueries } from '@/hooks/use-search-queries'

export default function SearchBar() {
  const inputRef = useRef<HTMLInputElement>(null)
  const { query, setQuery, filters } = useSearchStore()
  const { searchMutation } = useSearchQueries()

  // Focus input on keyboard shortcuts: Ctrl+K or '/'
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.key === 'k') || e.key === '/') {
        if (document.activeElement !== inputRef.current) {
          e.preventDefault()
          inputRef.current?.focus()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      searchMutation.mutate({ query, filters })
    }
  }

  const handleClear = () => {
    setQuery('')
    inputRef.current?.focus()
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-4xl mx-auto mb-6">
      <div className="relative group">
        {/* Glow backdrop effect */}
        <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500 rounded-2xl blur-lg opacity-20 group-focus-within:opacity-50 transition duration-500" />
        
        {/* Main Search Input Container */}
        <div className="relative flex items-center bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200 dark:border-slate-800/80 rounded-2xl p-2 shadow-2xl transition-all duration-300">
          <div className="flex items-center pl-3 pr-2 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors">
            <Search className="w-5 h-5" />
          </div>
          
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Describe the file you are looking for... (e.g. 'projected annual revenue summary')"
            className="w-full bg-transparent border-0 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 text-base md:text-lg py-2.5 px-2 focus:ring-0 focus:outline-none"
          />

          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white mr-1 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="submit"
            disabled={searchMutation.isPending || !query.trim()}
            className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 dark:from-indigo-600 dark:to-cyan-500 dark:hover:from-indigo-500 dark:hover:to-cyan-400 disabled:opacity-40 text-white font-semibold py-2.5 px-5 md:px-6 rounded-xl shadow-lg shadow-indigo-500/10 dark:shadow-cyan-950/20 active:scale-[0.98] transition-all text-sm shrink-0"
          >
            {searchMutation.isPending ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Search</span>
          </button>
        </div>
        
        {/* Keyboard shortcut hint */}
        <div className="absolute right-36 top-1/2 -translate-y-1/2 hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded text-slate-400 dark:text-slate-500 text-xs pointer-events-none group-focus-within:opacity-0 transition-opacity mr-3 select-none">
          <kbd className="font-sans">Ctrl</kbd>
          <span>+</span>
          <kbd className="font-sans">K</kbd>
        </div>
      </div>
    </form>
  )
}
