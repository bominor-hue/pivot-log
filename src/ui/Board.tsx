import { useMemo, useState } from 'react'
import { useNav, fmtWhen } from './common'
import { CropGlyph } from './brand'
import { sortJobs } from './Today'

// The office board (Bo, Nov 28 2026): every pivot in one table for the morning check, with the
// soil water, the last 7 days of water and rain, the season's applied water, and what to do.
// Runs nobody closed sit at the top so they get fixed before records go out.

type Sort = 'urgent' | 'name' | 'farm'

const DO: Record<string, [string, string]> = {
  run: ['Running', 'p-run'], now: ['Water today', 'p-now'], soon: ['Soon', 'p-soon'], ok: ['Hold', 'p-ok'], none: ['–', 'p-none'],
}

export function Board() {
  const { state, push, turn } = useNav()
  const [sort, setSort] = useState<Sort>('urgent')
  const jobs = useMemo(() => sortJobs(state), [state])
  const rows = useMemo(() => {
    const r = [...jobs.check, ...jobs.all.filter((j) => !j.issue)]
    if (sort === 'name') r.sort((a, b) => a.p.pivot.name.localeCompare(b.p.pivot.name, undefined, { numeric: true }))
    if (sort === 'farm') r.sort((a, b) => a.p.farm.name.localeCompare(b.p.farm.name) || a.p.pivot.name.localeCompare(b.p.pivot.name, undefined, { numeric: true }))
    return r
  }, [jobs, sort])
  const rain = Math.max(0, ...state.fields.map((f) => f.days.at(-1)?.rain ?? 0))
  const last7 = useMemo(() => {
    const end = state.fields.flatMap((f) => f.days.map((d) => d.date)).sort().at(-1)
    if (!end) return [] as string[]
    const out: string[] = []
    for (let i = 6; i >= 0; i--) out.push(new Date(Date.parse(end + 'T00:00:00Z') - i * 86400000).toISOString().slice(0, 10))
    return out
  }, [state.fields])
  return <>
    <div className="tiles">
      <div className="tile"><b>{jobs.on.length + jobs.check.filter((j) => j.status === 'now').length}</b><span>to water today</span></div>
      <div className="tile"><b>{state.pivots.filter((p) => p.running).length}</b><span>running now</span></div>
      <div className="tile"><b>{rain.toFixed(2)}<small> in</small></b><span>most rain, last day</span></div>
      <div className={`tile${jobs.check.length ? ' warn' : ''}`}><b>{jobs.check.length}</b><span>runs to check</span></div>
    </div>
    <div className="boardbar">
      <span>Sort</span>
      <div className="seg">{([['urgent', 'Most urgent'], ['farm', 'Farm'], ['name', 'Name']] as [Sort, string][]).map(([v, l]) =>
        <button key={v} type="button" className={sort === v ? 'on' : ''} onClick={() => setSort(v)}>{l}</button>)}</div>
    </div>
    <div className="card boardwrap">
      <table className="board">
        <thead><tr>
          <th>Pivot</th><th className="hide-s">Farm</th><th>Soil water</th><th className="hide-s">Last 7 days</th><th className="num hide-s">Applied, season</th><th className="hide-m">Last run</th><th>Do</th>
        </tr></thead>
        <tbody>{rows.map((j) => {
          const f = j.field
          const modeled = f && f.advice.status !== 'none' && f.advice.status !== 'off'
          const full = modeled ? Math.round(100 - f!.advice.pctDry) : null
          const byDate = new Map(f?.days.map((d) => [d.date, d]) ?? [])
          const [label, pill] = j.issue ? ['Check', 'p-soon'] : DO[j.status]
          return (
            <tr key={j.p.pivot.id} onClick={() => push({ kind: 'pivot', id: j.p.pivot.id })}>
              <td><span className="pv"><CropGlyph crop={(j.crop ?? 'All') as any} /><b>{j.p.pivot.name}</b></span>{j.issue && <small className="warn">{j.issue}</small>}</td>
              <td className="hide-s">{j.p.farm.name}</td>
              <td>{full === null ? <span className="muted">{f?.advice.line ?? 'No field'}</span> :
                <span className="soilbar"><span className="bar"><i style={{ width: `${full}%`, background: `var(--${j.status === 'now' ? 'coral' : j.status === 'soon' ? 'amber' : j.status === 'run' ? 'water' : 'leaf'})` }} /></span>{full}%</span>}</td>
              <td className="hide-s"><span className="wk" aria-label="Last 7 days: blue ran, green rain">{last7.map((d) => {
                const day = byDate.get(d)
                const cls = day && day.appliedGross > 0 ? 'w' : day && day.rain >= 0.1 ? 'r' : ''
                return <i key={d} className={cls} title={`${d}${day ? `: rain ${day.rain.toFixed(2)} in, applied ${day.appliedGross.toFixed(2)} in` : ''}`} />
              })}</span></td>
              <td className="num hide-s">{f ? `${f.appliedIn.toFixed(1)} in` : '–'}</td>
              <td className="hide-m muted">{j.p.running ? 'On now' : j.p.lastRun?.stop ? fmtWhen(j.p.lastRun.stop) : 'None'}</td>
              <td onClick={(e) => e.stopPropagation()}>
                {j.status === 'run' ? <button className={`pill ${pill}`} onClick={() => turn(j.p.pivot.id, 'off')}>{label === 'Check' ? 'Check' : 'Turn off'}</button>
                  : j.status === 'now' || j.status === 'soon' ? <button className={`pill ${pill}`} onClick={() => turn(j.p.pivot.id, 'on')}>{label}</button>
                  : <span className={`pill ${pill}`}>{label}</span>}
              </td>
            </tr>)
        })}</tbody>
      </table>
    </div>
    <p className="note">Blue squares are days it ran, green are days with rain of 0.10 in or more. Tap a row to open the pivot. Applied water is gross inches over the pivot's acres.</p>
  </>
}
