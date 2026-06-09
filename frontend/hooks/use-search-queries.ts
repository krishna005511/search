import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchStore, SearchFilters, SearchResultItem, DashboardStats } from '@/store/use-search-store'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'

export interface SystemConfig {
  monitored_dir: string
  embedding_model: string
  rerank_model: string
  chunk_size: number
  chunk_overlap: number
  device: string
}

export const useSearchQueries = () => {
  const queryClient = useQueryClient()
  const { setResults, setStats } = useSearchStore()

  // 1. Search Mutation
  const searchMutation = useMutation({
    mutationFn: async ({ query, filters }: { query: string; filters: SearchFilters }) => {
      const response = await fetch(`${API_BASE}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          file_types: filters.file_types.length > 0 ? filters.file_types : null,
          date_start: filters.date_start,
          date_end: filters.date_end,
          min_size: filters.min_size,
          max_size: filters.max_size,
          folder_scope: filters.folder_scope ? filters.folder_scope : null,
          limit: 20,
        }),
      })

      if (!response.ok) {
        throw new Error('Search request failed')
      }

      const data = await response.json()
      return data.results as SearchResultItem[]
    },
    onSuccess: (data) => {
      setResults(data)
    },
  })

  // 2. Fetch System Stats
  const statsQuery = useQuery({
    queryKey: ['systemStats'],
    queryFn: async () => {
      const response = await fetch(`${API_BASE}/stats`)
      if (!response.ok) {
        throw new Error('Failed to fetch system stats')
      }
      const data = await response.json()
      setStats(data as DashboardStats)
      return data as DashboardStats
    },
    // Poll stats every 2 seconds if the system is currently indexing, otherwise poll every 15 seconds
    refetchInterval: (query) => {
      const data = query.state.data as DashboardStats | undefined
      return data?.indexing_status === 'indexing' ? 2000 : 15000
    },
  })

  // 3. Manual Index trigger
  const triggerScanMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`${API_BASE}/files/scan`, {
        method: 'POST',
      })
      if (!response.ok) {
        throw new Error('Failed to start scan')
      }
      return response.json()
    },
    onSuccess: () => {
      // Refresh stats
      queryClient.invalidateQueries({ queryKey: ['systemStats'] })
    },
  })

  // 4. Get System Config
  const configQuery = useQuery({
    queryKey: ['systemConfig'],
    queryFn: async () => {
      const response = await fetch(`${API_BASE}/config`)
      if (!response.ok) {
        throw new Error('Failed to fetch system configuration')
      }
      return (await response.json()) as SystemConfig
    },
  })

  // 5. Update Monitored Folder path
  const updateFolderMutation = useMutation({
    mutationFn: async (monitored_dir: string) => {
      const response = await fetch(`${API_BASE}/config/folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monitored_dir }),
      })
      if (!response.ok) {
        const errData = await response.json()
        throw new Error(errData.detail || 'Failed to update monitored folder')
      }
      return response.json()
    },
    onSuccess: () => {
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['systemConfig'] })
      queryClient.invalidateQueries({ queryKey: ['systemStats'] })
    },
  })

  return {
    searchMutation,
    statsQuery,
    triggerScanMutation,
    configQuery,
    updateFolderMutation,
  }
}
