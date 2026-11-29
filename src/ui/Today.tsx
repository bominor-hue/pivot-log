import { useMemo, useState } from 'react'
import type { PivotView } from '../domain/farm'
import { STATUS_ORDER, cropUseToday, lastNightRain, pivotStatus, soilFull, type PivotStatus } from '../domain/crop'
import { locale, t } from '../i18n'
import { CropBar, Head, fmtClock, fmtHours, hoursSince, milesBetween, useGeo, useNav } from './common'
import { CropTile, MiniPivot } from './brand'
import { Board } from './Board'

// Today, 2027 layout (Bo picked direction A, Nov 28 2026): one list of jobs in the order the crew
// does them. Every row carries its own button, so logging a run is two taps. The office can switch
// to the Board (all pivots in one table); on a wide screen the office opens on the Board.

const CROP_WORD: Record<string, string> = { Cotton: 'cotton', Peanuts: 'peanut', Corn: 'corn' }

export function Today() {
  const { state, crop = 'All', canAdmin, todayView, setTodayView } = useNav()
  const view = canAdmin ? todayView ?? 'jobs' : 'jobs'
  const dateLabel = new Date(state.asOf + 'T12:00:00').toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' })
  const label = crop === 'All' ? t('pivots') : t(`${CROP_WORD[crop]} pivots`)
  const acres = state.pivots.reduce((s, p) => s + (p.acres ?? 0), 0)
  return (
    <div className={`page${view === 'board' ? ' wide' : ''}`}>
      <Head title={t('Today')} sub={<>{dateLabel}{state.asOf !== new Date().toISOString().slice(0, 10) ? ` (${t('as of')})` : ''} · {state.pivots.length} {label} · {Math.round(acres).toLocaleString()} ac</>} />
      <div className="today-tools">
        {canAdmin && setTodayView && <div className="seg" role="group" aria-label="Today view">
          <button type="button" className={view === 'jobs' ? 'on' : ''} onClick={() => setTodayView('jobs')}>{t('Jobs')}</button>
          <button type="button" className={view === 'board' ? 'on' : ''} onClick={() => setTodayView('board')}>{t('Board')}</button>
        </div>}
        <LangToggle />
      </div>
      {!state.fields.length && crop === 'All' ? <Empty /> : <>
        <CropBar />
        {view === 'board' ? <Board /> : <Jobs />}
      </>}
    </div>
  )
}

export function LangToggle() {
  const { lang = 'en', setLang } = useNav()
  if (!setLang) return null
  return (
    <div className="lang" role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
      <button type="button" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
    </div>
  )
}

function Empty() {
  const { push } = useNav()
  return (
    <div className="card" style={{ padding: 16 }}>
      <b>No fields yet.</b>
      <p className="note" style={{ margin: '6px 0 0' }}>Import your fields and the pivot info sheet, or load the JA Minor 2026 demo to try it.</p>
      <button className="cta" onClick={() => push({ kind: 'import' })}>Import fields and pivots</button>
    </div>
  )
}

type Job = { p: PivotView; status: PivotStatus; crop: string | null; sub: string; issue: string | null; field: ReturnType<typeof pivotStatus>['field'] }

/** Everything on Today, sorted into the crew's jobs. Exported for the Board and tests. */
export function sortJobs(state: ReturnType<typeof useNav>['state']) {
  const all: Job[] = state.pivots.map((p) => {
    const s = pivotStatus(p, state.fields)
    const still = p.running?.issues.find((i) => i.startsWith('Still')) ?? null
    const gap = p.runs.find((r) => r !== p.running && r.issues.some((i) => !i.startsWith('No ')))
    const issue = still ?? (gap ? gap.issues.filter((i) => !i.startsWith('No ')).join('; ') : null)
    return { p, ...s, issue, sub: '' }
  }).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (b.field?.advice.pctDry ?? 0) - (a.field?.advice.pctDry ?? 0) || a.p.pivot.name.localeCompare(b.p.pivot.name, undefined, { numeric: true }))
  return {
    all,
    check: all.filter((j) => j.issue),
    on: all.filter((j) => j.status === 'now' && !j.issue),
    running: all.filter((j) => j.status === 'run' && !j.issue),
    soon: all.filter((j) => j.status === 'soon' && !j.issue),
    hold: all.filter((j) => (j.status === 'ok' || j.status === 'none') && !j.issue),
  }
}

function soilLine(j: Job): string {
  const f = j.field
  if (!f || f.advice.status === 'none' || f.advice.status === 'off') return t(f?.advice.line ?? 'No field this year')
  const full = Math.round(100 - f.advice.pctDry)
  const wet = f.days.at(-1)?.rain ?? 0
  return [t('Soil {n}% full', { n: full }), j.status === 'soon' || j.status === 'ok' ? t(f.advice.line) : null, wet >= 0.1 ? t('rain {x} in last night', { x: wet.toFixed(2) }) : null].filter(Boolean).join(' · ')
}

function runLine(p: PivotView): string {
  const r = p.running!
  const bits = [t('On {h}', { h: fmtHours(hoursSince(r.start!)) }), r.direction === 'reverse' ? t('Reverse') : r.direction ? t('Forward') : null, r.percentTimer ? `${r.percentTimer}%` : null]
  if (r.eta) bits.unshift(Date.parse(r.eta) > Date.now() ? t('Back around {t}', { t: fmtClock(r.eta) }) : t('Should be around since {t}', { t: fmtClock(r.eta) }))
  return bits.filter(Boolean).join(' · ')
}

function Jobs() {
  const { state, push } = useNav()
  const geo = useGeo()
  const [showHold, setShowHold] = useState(false)
  const j = useMemo(() => sortJobs(state), [state])
  const soil = soilFull(state.fields)
  const rain = lastNightRain(state.fields)
  const use = cropUseToday(state.fields)
  const modeled = soil !== null
  const probeGaps = state.fields.filter((f) => f.probeGap)
  const near = useMemo(() => {
    if (!geo) return []
    return state.pivots.filter((p) => p.pivot.lat != null).map((p) => ({ p, mi: milesBetween(geo, { lat: p.pivot.lat!, lon: p.pivot.lon! }) })).sort((a, b) => a.mi - b.mi).slice(0, 3)
  }, [geo, state.pivots])
  const toCheck = j.check.length + probeGaps.length
  const holdShown = showHold ? j.hold : []
  return <>
    <div className="card sumcard">
      <h2>{!modeled ? t('No water balance yet') : j.on.length ? t('Water {n} today', { n: j.on.length }) : t('Nothing needs water today')}</h2>
      <p>{[t('{n} running', { n: j.running.length + j.check.filter((x) => x.status === 'run').length }), toCheck ? t('{n} to check', { n: toCheck }) : null].filter(Boolean).join(' · ')}</p>
      {modeled && <div className="stats">
        <div><b>{soil}%</b><span>{t('Soil full')}</span></div>
        <div><b>{rain.inches.toFixed(2)}<small> in</small></b><span>{t('Rain last night')}</span></div>
        <div><b>{(use ?? 0).toFixed(2)}<small> in</small></b><span>{t('Crop use today')}</span></div>
      </div>}
    </div>

    {toCheck > 0 && <Section title={t('Check first')} n={toCheck} tone="soon">
      {j.check.map((x) => <JobRow key={x.p.pivot.id} j={x} sub={x.issue!.split('; ').map((i) => t(i)).join('; ')} action={x.status === 'run' ? 'off' : 'open'} warn />)}
      {probeGaps.map((f) => (
        <div key={f.field.id} className="job">
          <button className="jm" onClick={() => push({ kind: 'field', id: f.field.id })}>
            <span className="ic"><CropTile crop={f.season?.crop ?? null} /></span>
            <span className="t"><b>{f.field.name}</b><span className="warn">Probe {f.probeGap!.probe.toFixed(0)}% used vs model {f.probeGap!.model.toFixed(0)}%</span></span>
          </button>
          <button className="jb jb-check" onClick={() => push({ kind: 'field', id: f.field.id })}>{t('Check')}</button>
        </div>))}
    </Section>}

    <Section title={t('Turn on')} n={j.on.length} tone="now">
      {j.on.map((x) => <JobRow key={x.p.pivot.id} j={x} sub={soilLine(x)} action="on" />)}
    </Section>

    {j.running.length > 0 && <Section title={t('Running')} n={j.running.length} tone="run">
      {j.running.map((x) => <JobRow key={x.p.pivot.id} j={x} sub={runLine(x.p)} action="off" />)}
    </Section>}

    {j.soon.length > 0 && <Section title={t('Coming up')} n={j.soon.length} tone="soon">
      {j.soon.map((x) => <JobRow key={x.p.pivot.id} j={x} sub={soilLine(x)} action="on" quiet />)}
    </Section>}

    {j.hold.length > 0 && <>
      <div className="jsec"><span className="dot d-ok" />{t('Hold')}<small>{j.hold.length}</small>
        <button className="link" onClick={() => setShowHold((s) => !s)}>{showHold ? t('Hide') : t('Show {n} more', { n: j.hold.length })}</button></div>
      {showHold && <div className="card">{holdShown.map((x) => <JobRow key={x.p.pivot.id} j={x} sub={soilLine(x)} action="on" quiet />)}</div>}
    </>}

    {near.length > 0 && <>
      <div className="jsec">{t('Near me')}</div>
      <div className="card">{near.map(({ p, mi }) => {
        const x = j.all.find((y) => y.p === p)!
        return <JobRow key={p.pivot.id} j={x} sub={`${mi.toFixed(1)} mi · ${p.running ? runLine(p) : soilLine(x)}`} action={p.running ? 'off' : 'on'} quiet />
      })}</div>
    </>}
    <p className="note">{t('Tap a button to log it. Tap a name to open the pivot.')}</p>
  </>
}

function Section({ title, n, tone, children }: { title: string; n: number; tone: string; children: React.ReactNode }) {
  return <>
    <div className="jsec"><span className={`dot d-${tone}`} />{title}<small>{n}</small></div>
    {n ? <div className="card">{children}</div> : <p className="note" style={{ margin: '0 4px' }}>{t('Nothing to do in this list.')}</p>}
  </>
}

function JobRow({ j, sub, action, quiet, warn }: { j: Job; sub: string; action: 'on' | 'off' | 'open'; quiet?: boolean; warn?: boolean }) {
  const { push, turn } = useNav()
  const name = j.p.pivot.name
  return (
    <div className="job">
      <button className="jm" onClick={() => push({ kind: 'pivot', id: j.p.pivot.id })}>
        <span className="ic">{j.p.running ? <span className="runic"><MiniPivot /></span> : <CropTile crop={j.crop} />}</span>
        <span className="t"><b>{name}</b><span className={warn ? 'warn' : ''}>{sub}{j.p.acres ? ` · ${Math.round(j.p.acres)} ac` : ''}</span></span>
      </button>
      {action === 'on' ? <button className={`jb ${quiet ? 'jb-quiet' : 'jb-on'}`} onClick={() => turn(j.p.pivot.id, 'on')} aria-label={`${t('Turn on')} ${name}`}>{t('Turn on')}</button>
        : action === 'off' ? <button className={`jb ${warn ? 'jb-check' : 'jb-off'}`} onClick={() => turn(j.p.pivot.id, 'off')} aria-label={`${t('Turn off')} ${name}`}>{t('Turn off')}</button>
        : <button className="jb jb-check" onClick={() => push({ kind: 'pivot', id: j.p.pivot.id })}>{t('Open')}</button>}
    </div>
  )
}
