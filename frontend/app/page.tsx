'use client'

import React, { useEffect } from 'react'
import { Search, Database, Cpu, Sun, Moon } from 'lucide-react'
import { useSearchStore } from '@/store/use-search-store'
import { useSearchQueries } from '@/hooks/use-search-queries'
import SearchBar from '@/components/search-bar'
import FilterPanel from '@/components/filter-panel'
import SearchResults from '@/components/search-results'
import PreviewPanel from '@/components/preview-panel'
import Dashboard from '@/components/dashboard'

export default function Home() {
  const { activeTab, setActiveTab, stats, theme, toggleTheme } = useSearchStore()
  const { statsQuery, configQuery } = useSearchQueries()

  // Initialize data fetching at startup
  useEffect(() => {
    statsQuery.refetch()
    configQuery.refetch()
  }, [statsQuery, configQuery])

  return (
    <div className="flex flex-col min-h-screen relative overflow-hidden bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      {/* Ambient background glow spots */}
      <div className="absolute top-[-200px] left-[-200px] w-[600px] h-[600px] rounded-full bg-indigo-500/5 dark:bg-indigo-500/10 blur-[130px] pointer-events-none animate-pulse duration-[8000ms]" />
      <div className="absolute bottom-[-200px] right-[-200px] w-[700px] h-[700px] rounded-full bg-cyan-500/5 dark:bg-cyan-500/10 blur-[150px] pointer-events-none animate-pulse duration-[12000ms]" />

      {/* Premium Header */}
      <header className="sticky top-0 z-40 w-full bg-white/70 dark:bg-slate-900/60 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between transition-colors duration-300">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-indigo-500 to-cyan-500 dark:from-indigo-600 dark:to-cyan-400 p-2 rounded-xl shadow-lg shadow-indigo-500/20">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900 dark:text-white text-base tracking-tight leading-none">
              Semantic File Search
            </h1>
            <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-widest mt-1 block">
              100% Offline AI Local Engine
            </span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-3">
          {/* Navigation Tabs */}
          <nav className="flex bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800/80 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('search')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === 'search'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
            
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === 'dashboard'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Database className="w-4 h-4" />
              <span>Dashboard</span>
              {stats?.indexing_status === 'indexing' && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
                </span>
              )}
            </button>
          </nav>

          {/* Theme Switcher Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-350 dark:hover:text-white border border-slate-200 dark:border-slate-800 rounded-xl transition-all duration-200 active:scale-95 shadow-sm"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col p-6 w-full max-w-[1600px] mx-auto overflow-hidden z-10">
        {activeTab === 'search' ? (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            {/* Search Input and Filters */}
            <div className="shrink-0">
              <SearchBar />
              <FilterPanel />
            </div>

            {/* Split view results & preview */}
            <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
              <SearchResults />
              <PreviewPanel />
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto pb-12">
            <Dashboard />
          </div>
        )}
      </main>
      
    </div>
  )
}

