import { BarCell } from '../../components/Controls'
import DataTable from '../../components/DataTable'
import ZoomImage from '../../components/Lightbox'
import Panel from '../../components/Panel'
import { Async, EmptyState, Skeleton } from '../../components/States'
import { useResource } from '../../hooks/useResource'
import { getKnowledge, imageUrl } from '../../lib/data'
import { fmtCompact, fmtNumber, fmtPercent } from '../../lib/format'

export default function Clusters() {
  const knowledge = useResource('knowledge', getKnowledge)

  return (
    <Async result={knowledge} skeleton={<Skeleton height={320} />}>
      {(data) => {
        const profiles = data.cluster_profiles ?? []
        const a = data.anomaly_stats ?? {}
        if (profiles[0]?.share == null) {
          return <EmptyState title="Outputs are from an older pipeline version">Re-run the pipeline to see cluster profiles.</EmptyState>
        }
        const ratio = a.attack_share_overall ? a.attack_share_in_anomalies / a.attack_share_overall : null
        return (
          <div className="stack">
            <Panel title="Traffic profiles" subtitle="K-Means, k = 3, on log-scaled duration, packets and throughput" flush>
              <DataTable
                caption="Cluster profiles"
                rows={profiles}
                rowKey={(r) => r.id}
                exportName="cluster-profiles"
                initialSort={{ key: 'share', dir: 'desc' }}
                columns={[
                  { key: 'label', label: 'Profile' },
                  { key: 'share', label: 'Share of flows', width: 180, render: (r) => <BarCell value={r.share} tone="neutral" label={fmtPercent(r.share, 0)} /> },
                  { key: 'attack_share', label: 'Attack share', width: 180, render: (r) => <BarCell value={r.attack_share} label={fmtPercent(r.attack_share, 0)} /> },
                  { key: 'dominant_attack', label: 'Main attack', render: (r) => r.dominant_attack ?? '—' },
                  { key: 'median_duration', label: 'Median duration (µs)', align: 'right', render: (r) => fmtCompact(r.median_duration) },
                  { key: 'median_bytes_per_sec', label: 'Median bytes/s', align: 'right', render: (r) => fmtCompact(r.median_bytes_per_sec) },
                ]}
              />
            </Panel>

            <div className="grid cols-1-2">
              <Panel title="Anomalies" subtitle="Local Outlier Factor, 5% contamination">
                <div className="stat-strip" style={{ marginBottom: 12 }}>
                  <div className="stat">
                    <p className="stat-label">Outliers</p>
                    <p className="stat-value">{fmtNumber(a.detected_count)}</p>
                  </div>
                  <div className="stat">
                    <p className="stat-label">Analysed</p>
                    <p className="stat-value">{fmtNumber(a.total_analyzed)}</p>
                  </div>
                </div>
                <dl className="deflist">
                  <dt>Attack share in outliers</dt><dd className="mono">{fmtPercent(a.attack_share_in_anomalies)}</dd>
                  <dt>Attack share overall</dt><dd className="mono">{fmtPercent(a.attack_share_overall)}</dd>
                </dl>
                {ratio != null && (
                  <p className="text-2 small" style={{ marginTop: 12 }}>
                    {ratio >= 1
                      ? `Outliers are ${ratio.toFixed(2)}× as likely to be attacks as an average flow. Weak on its own, but useful alongside the classifier.`
                      : 'Outliers are less likely than average to be attacks: in these three measures most attacks look like normal traffic.'}
                  </p>
                )}
              </Panel>
              <Panel title="Cluster map" subtitle="Log duration vs. log throughput, 8,000-flow sample">
                <ZoomImage src={imageUrl('clustering_visual.png')} alt="Scatter plot of K-Means traffic clusters" />
              </Panel>
            </div>
          </div>
        )
      }}
    </Async>
  )
}
