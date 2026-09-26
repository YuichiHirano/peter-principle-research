import { getCurrentFit, getFitBand } from '../../domain/organization'
import type { MonthlyReport } from '../../domain/simulation'
export function HorizonPanel({ reports, onSelect }: { reports: readonly MonthlyReport[]; onSelect: (month: number) => void }) {
  return <details className="horizon-panel"><summary>3年・10年・20年の到達点を比較</summary><div className="decision-table" tabIndex={0}><table><caption>同じ実行の途中時点。能力分布は月末の役職適合度。</caption><thead><tr><th>時点</th><th>累積実成果</th><th>累積転入</th><th>累積転出</th><th>能力分布 高／中／低</th></tr></thead><tbody>{[36, 120, 240].map((month) => {
    const report = reports[month - 1]
    const through = reports.filter((item) => item.month <= month)
    const sum = (key: 'grossOutput' | 'incomingTransfers' | 'voluntaryDepartures') => through.reduce((total, item) => total + item[key], 0).toLocaleString('ja-JP', { maximumFractionDigits: 1 })
    const distribution = report ? (['high', 'medium', 'low'] as const).map((band) => report.employees.filter((person) => getFitBand(getCurrentFit(person)) === band).length).join(' / ') : ''
    return <tr key={month}><td><button disabled={!report} onClick={() => onSelect(month)}>{month / 12}年（{month}か月）</button></td>{report ? <><td>{sum('grossOutput')}</td><td>{sum('incomingTransfers')}</td><td>{sum('voluntaryDepartures')}</td><td>{distribution}人</td></> : <td colSpan={4}>未到達</td>}</tr>
  })}</tbody></table></div></details>
}
