import { expect, it } from 'vitest'
import { csvCell, monthlyExport, batchExport } from './csv'
import { advanceMonth, createSimulation } from '../simulation/month'
import { summarize } from '../simulation/metrics'
it('exports observed rows and matching metadata, protecting spreadsheet expressions', () => {
  expect(csvCell('=1+1')).toBe('"\'=1+1"'); expect(csvCell('  @SUM(A1)')).toBe('"\'  @SUM(A1)"')
  expect(csvCell('a,"b"')).toBe('"a,""b"""'); expect(csvCell(-5)).toBe('-5'); expect(csvCell(null)).toBe('')
  const state = advanceMonth(advanceMonth(createSimulation()))
  const result = monthlyExport(state, 'A', '=不正な式', 'test-id')
  expect(result.csv.trim().split('\r\n')).toHaveLength(3)
  expect(result.csv).toContain(String(state.totals.grossOutput))
  expect(result.metadata).toMatchObject({ experimentId: 'test-id', company: 'A', modelVersion: state.organization.modelVersion })
  const summary = summarize(state), experiment = { config: state.organization.config, policyA: state.policy, policyB: state.policy }
  const batch = batchExport(experiment, [{ index: 0, seed: 'paired-seed', a: summary, b: summary }], 10, '比較', 'batch-id')
  expect(batch.metadata).toMatchObject({ plannedPairs: 10, completedPairs: 1, experimentId: 'batch-id' })
  expect(batch.csv).toContain('"paired-seed"'); expect(batch.csv.trim().split('\r\n')).toHaveLength(2)
})
