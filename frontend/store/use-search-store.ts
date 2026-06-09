import { create } from 'zustand'

export interface SearchFilters {
  file_types: string[]
  date_start: string | null
  date_end: string | null
  min_size: number | null
  max_size: number | null
  folder_scope: string | null
}

export interface SearchResultItem {
  file_id: number
  filename: string
  filepath: string
  extension: string
  size: number
  modified_at: string
  score: number
  passage: string
  chunk_index: number
}

export interface DashboardStats {
  indexed_files_count: number
  total_chunks_count: number
  vector_count: number
  storage_usage_bytes: number
  last_index_time: string | null
  indexing_status: 'idle' | 'indexing'
}

interface SearchStore {
  query: string
  filters: SearchFilters
  results: SearchResultItem[]
  selectedResult: SearchResultItem | null
  stats: DashboardStats | null
  activeTab: 'search' | 'dashboard'
  theme: 'light' | 'dark'
  toggleTheme: () => void
  setQuery: (query: string) => void
  setFilters: (filters: Partial<SearchFilters>) => void
  resetFilters: () => void
  setResults: (results: SearchResultItem[]) => void
  setSelectedResult: (result: SearchResultItem | null) => void
  setStats: (stats: DashboardStats | null) => void
  setActiveTab: (tab: 'search' | 'dashboard') => void
}

const initialFilters: SearchFilters = {
  file_types: [],
  date_start: null,
  date_end: null,
  min_size: null,
  max_size: null,
  folder_scope: null,
}

export const useSearchStore = create<SearchStore>((set) => ({
  query: '',
  filters: initialFilters,
  results: [],
  selectedResult: null,
  stats: null,
  activeTab: 'search',
  theme: 'dark',
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  setQuery: (query) => set({ query }),
  setFilters: (newFilters) => set((state) => ({ filters: { ...state.filters, ...newFilters } })),
  resetFilters: () => set({ filters: initialFilters }),
  setResults: (results) => set({ results }),
  setSelectedResult: (selectedResult) => set({ selectedResult }),
  setStats: (stats) => set({ stats }),
  setActiveTab: (activeTab) => set({ activeTab }),
}))
