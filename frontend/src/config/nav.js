import { Database, FileBarChart, LayoutGrid, Settings, TerminalSquare, Workflow } from 'lucide-react'

export const VIEWS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, description: 'Traffic and detection at a glance' },
  { id: 'sources', label: 'Data Sources', icon: Database, description: 'Dataset, warehouse and schema' },
  { id: 'pipelines', label: 'ETL Pipelines', icon: Workflow, description: 'Pipeline stages and outputs' },
  { id: 'queries', label: 'Queries', icon: TerminalSquare, description: 'OLAP queries and results' },
  { id: 'reports', label: 'Reports', icon: FileBarChart, description: 'Model, rules and mining results' },
  { id: 'settings', label: 'Settings', icon: Settings, description: 'Appearance and connection' },
]

export const REPORT_TABS = [
  { id: 'classification', label: 'Classification' },
  { id: 'verification', label: 'Verification' },
  { id: 'patterns', label: 'Patterns' },
  { id: 'features', label: 'Features' },
  { id: 'clusters', label: 'Clusters' },
]

export const viewById = Object.fromEntries(VIEWS.map((v) => [v.id, v]))
