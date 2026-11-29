// Static data layer. Everything comes from public/data/, written by pipeline stage 8
// (etl/export_site_data.py). Files are fetched once and cached for the session.
import { QUERIES } from '../data/queries'
import { RUNNERS } from './olap'

const BASE = `${import.meta.env.BASE_URL}data/`
const cache = new Map()

function load(name) {
  if (!cache.has(name)) {
    const promise = fetch(`${BASE}${name}`).then(async (res) => {
      if (!res.ok) {
        const err = new Error(
          res.status === 404
            ? `${name} not found. Run the pipeline (stage 8 exports the dashboard data).`
            : `Could not load ${name} (${res.status}).`,
        )
        err.status = res.status
        throw err
      }
      return res.json()
    })
    promise.catch(() => cache.delete(name))
    cache.set(name, promise)
  }
  return cache.get(name)
}

const notFound = (message) => Object.assign(new Error(message), { status: 404 })

export const imageUrl = (name) => `${BASE}images/${name}`

export const getManifest = () => load('manifest.json')
export const getSummary = async () => (await getManifest()).summary
export const getClasses = async () => (await getSummary()).attack_classes ?? []
export const getWarehouse = async () => (await getManifest()).warehouse
export const getPipeline = async () => (await getManifest()).pipeline

export const getModel = () => load('model.json')
export async function getModelRules(attack) {
  return (await getModel()).rules?.[attack] ?? []
}

export const getFeatures = () => load('features.json')
export const getKnowledge = () => load('knowledge.json')
export const getRules = () => load('rules.json')

export async function getVerificationList() {
  const data = await load('verification.json')
  return Object.entries(data.attacks ?? {}).map(([attack, v]) => ({
    attack,
    verdict: v.verdict,
    f1_score: v.f1_score,
    flows: v.statistical?.flows ?? null,
  }))
}

export async function getVerification(attack) {
  const data = await load('verification.json')
  const entry = data.attacks?.[attack]
  if (!entry) throw notFound(`No verification data for ${attack}.`)
  return { ...entry, baseline: data.baseline }
}

export const getQueries = async () => QUERIES

/** Run a saved OLAP query against the cube. Returns { rows, ms }. */
export async function runQuery(id, filters) {
  const run = RUNNERS[id]
  if (!run) throw notFound(`Unknown query: ${id}`)
  const cube = await load('cube.json')
  const started = performance.now()
  const rows = run(cube, filters)
  return { rows, ms: Math.max(1, Math.round(performance.now() - started)) }
}

export function clearCache() {
  cache.clear()
}
