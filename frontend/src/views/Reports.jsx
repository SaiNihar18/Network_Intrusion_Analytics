import { Tabs } from '../components/Controls'
import { PageHead } from '../components/Panel'
import { REPORT_TABS } from '../config/nav'
import { navigate } from '../lib/router'
import Classification from './reports/Classification'
import Clusters from './reports/Clusters'
import Features from './reports/Features'
import Patterns from './reports/Patterns'
import Verification from './reports/Verification'

const TABS = { classification: Classification, verification: Verification, patterns: Patterns, features: Features, clusters: Clusters }

const DESCRIPTIONS = {
  classification: 'Decision-tree performance on the held-out test set, and the rules it learned for each attack.',
  verification: 'Each attack checked from three independent angles: statistics, mined patterns and classifier logic.',
  patterns: 'FP-Growth association rules linking traffic characteristics to a specific attack.',
  features: 'Flow measures ranked by the information gain they give for separating traffic classes.',
  clusters: 'Unsupervised traffic profiles (K-Means) and outliers (Local Outlier Factor).',
}

export default function Reports({ sub }) {
  const tab = TABS[sub] ? sub : 'classification'
  const Tab = TABS[tab]
  return (
    <>
      <PageHead title="Reports" description={DESCRIPTIONS[tab]} />
      <Tabs label="Report" tabs={REPORT_TABS} value={tab} onChange={(id) => navigate('reports', id)} />
      <div role="tabpanel" aria-labelledby={`tab-${tab}`}>
        <Tab />
      </div>
    </>
  )
}
