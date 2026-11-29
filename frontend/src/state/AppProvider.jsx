import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useResource } from '../hooks/useResource'
import { getManifest } from '../lib/data'
import { AppContext } from './context'

const STORAGE_KEY = 'ida.settings'
const DEFAULT_SETTINGS = { theme: 'system', density: 'comfortable', defaultAttack: 'DDoS' }
const EMPTY_FILTERS = { from: '', to: '', attack: '' }

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }
  } catch {
    return DEFAULT_SETTINGS
  }
}

const darkQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
const subscribeScheme = (cb) => {
  darkQuery?.addEventListener('change', cb)
  return () => darkQuery?.removeEventListener('change', cb)
}
const getSystemDark = () => Boolean(darkQuery?.matches)

export default function AppProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings)
  const [filters, setFiltersState] = useState(EMPTY_FILTERS)
  const [chosenAttack, setChosenAttack] = useState(null)
  const [paletteOpen, setPaletteOpen] = useState(false)

  const systemDark = useSyncExternalStore(subscribeScheme, getSystemDark, () => false)
  const resolvedTheme = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme

  // The manifest carries the dataset summary, warehouse stats and pipeline status.
  const manifest = useResource('manifest', getManifest)
  const summary = useMemo(
    () => ({ ...manifest, data: manifest.data?.summary ?? null }),
    [manifest],
  )
  const classes = useMemo(() => manifest.data?.summary?.attack_classes ?? [], [manifest.data])

  // Apply theme and density to the document and remember settings.
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolvedTheme
    root.dataset.density = settings.density
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      /* storage blocked */
    }
  }, [resolvedTheme, settings])

  const updateSettings = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), [])
  const setFilters = useCallback((patch) => setFiltersState((f) => ({ ...f, ...patch })), [])
  const resetFilters = useCallback(() => setFiltersState(EMPTY_FILTERS), [])
  const toggleTheme = useCallback(
    () => setSettings((s) => ({ ...s, theme: resolvedTheme === 'dark' ? 'light' : 'dark' })),
    [resolvedTheme],
  )

  const fallbackAttack = classes.includes(settings.defaultAttack) ? settings.defaultAttack : classes[0] ?? null
  const attack = chosenAttack && classes.includes(chosenAttack) ? chosenAttack : fallbackAttack

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      resolvedTheme,
      toggleTheme,
      filters,
      setFilters,
      resetFilters,
      filterKey: `|${filters.from}|${filters.to}|${filters.attack}`,
      hasFilters: Boolean(filters.from || filters.to || filters.attack),
      attack,
      setAttack: setChosenAttack,
      classes,
      manifest,
      summary,
      paletteOpen,
      setPaletteOpen,
    }),
    [settings, updateSettings, resolvedTheme, toggleTheme, filters, setFilters, resetFilters, attack, classes, manifest, summary, paletteOpen],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
