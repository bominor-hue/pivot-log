import { useMemo, useState } from 'react'
import { db, uid, type Entry, type PlannedStop } from '../db'
import { flow, hoursPerPass, inchesFrom } from '../domain/pivot'
import { stopHours } from '../domain/runs'
import { Seg, Sheet, fmtHours, fmtWhen, hoursSince, useNav } from './common'
import { locale, t } from '../i18n'

const localInput = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

/** Turn ON, Turn OFF, or log a past run. Every save is a new entry; nothing is overwritten. */
export function TurnSheet({ pivotId, mode, onClose }: { pivotId: string; mode: 'on' | 'off' | 'run'; onClose: () => void }) {
  const { state, me, toast } = useNav()
  const pv = state.pivots.find((p) => p.pivot.id === pivotId)!
  const lastOn = useMemo(() => state.entries.filter((e) => e.pivotId === pivotId && (e.action === 'on' || e.action === 'run')).sort((a, b) => b.happenedAt.localeCompare(a.happenedAt))[0], [state.entries, pivotId])
  const [when, setWhen] = useState<'now' | 'earlier'>('now')
  const [at, setAt] = useState(localInput())
  const [startAt, setStartAt] = useState(localInput(new Date(Date.now() - 24 * 3600000)))
  const [direction, setDirection] = useState<'forward' | 'reverse'>((lastOn?.direction as any) ?? 'forward')
  const [pct, setPct] = useState<number>(lastOn?.percentTimer ?? 50)
  const [stop, setStop] = useState<PlannedStop>('lap') // one lap unless changed
  const [startDeg, setStartDeg] = useState<string>('')
  const [stopDeg, setStopDeg] = useState<string>('')
  const endGun = true // Bo, Oct 14: the end gun always runs
  const [more, setMore] = useState(false)
  const [starting, setStarting] = useState(false)
  const [around, setAround] = useState<boolean | null>(null)
  const [askAround, setAskAround] = useState(false)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const f = flow(pv.pivot)
  const pass = hoursPerPass(pv.pivot, pct, pv.lapHours100?.hours ?? null)
  const perPass = pass && f && pv.acres ? inchesFrom(f.gpm, pass, pv.acres) : null
  const toStop = stopHours({ plannedStop: stop, direction, startDeg: startDeg === '' ? null : Number(startDeg), stopDeg: stopDeg === '' ? null : Number(stopDeg) }, pass)
  const startMs = when === 'now' ? Date.now() : Date.parse(at)
  const [running] = useState(pv.running) // keep what was running when the sheet opened, so the stop animation does not flash a warning
  const offHours = running ? (when === 'now' ? hoursSince(running.start!) : (Date.parse(at) - Date.parse(running.start!)) / 3600000) : null

  // Turn off: guess "made it around" from the lap time; the person can change it.
  const rPass = running?.percentTimer ? hoursPerPass(pv.pivot, running.percentTimer, pv.lapHours100?.hours ?? null) : null
  const ranH = offHours !== null ? Math.max(0, offHours) : null
  const guess = rPass && ranH !== null ? (ranH >= rPass * 0.95 ? true : ranH < rPass * 0.85 ? false : null) : null
  const pick = around ?? guess

  let startedTap = Date.now()
  async function save() {
    if (mode === 'off' && pick === null) { setAskAround(true); return }
    setSaving(true)
    startedTap = Date.now()
    if (mode !== 'run') setStarting(true)
    const coords = await new Promise<GeolocationCoordinates | null>((res) => {
      if (!('geolocation' in navigator)) return res(null)
      navigator.geolocation.getCurrentPosition((p) => res(p.coords), () => res(null), { timeout: 4000, maximumAge: 120000 })
    })
    const now = new Date().toISOString()
    const base: Entry = {
      id: uid(), pivotId, action: mode, happenedAt: when === 'now' ? now : new Date(at).toISOString(), recordedAt: now, who: me || 'Unknown',
      how: 'app', lat: coords?.latitude ?? null, lon: coords?.longitude ?? null, note: note || null, synced: 0,
    }
    if (mode === 'on' || mode === 'run') Object.assign(base, {
      direction, percentTimer: pct, plannedStop: stop, endGun,
      startDeg: startDeg === '' ? null : Number(startDeg), stopDeg: stop === 'position' && stopDeg !== '' ? Number(stopDeg) : null,
    })
    if (mode === 'off' || mode === 'run') base.madeItAround = mode === 'off' ? pick : around
    if (mode === 'run') { base.startAt = new Date(startAt).toISOString(); base.stopAt = new Date(at).toISOString(); base.happenedAt = base.stopAt; base.how = 'office' }
    if (mode === 'run' && Date.parse(base.stopAt!) <= Date.parse(base.startAt!)) { setSaving(false); toast(t('Stop must be after start')); return }
    await db.entries.add(base)
    // Ask once for notifications so the lap reminder can reach the lock screen while the app is open.
    if (mode === 'on' && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
    toast(mode === 'on' ? t('{p} on', { p: pv.pivot.name }) : mode === 'off' ? t('{p} off', { p: pv.pivot.name }) : t('Run saved'))
    if (mode !== 'run') await new Promise((r) => setTimeout(r, Math.max(0, 1300 - (Date.now() - startedTap))))
    onClose()
  }

  if (mode === 'on') {
    const back = toStop ? new Date(startMs + toStop * 3600000).toISOString() : null
    return (
      <Sheet onClose={onClose}>
        <div className="ton-head">
          <h2>{pv.pivot.name}</h2>
          <p className="sub">{pv.fields.map((x) => x.name).join(', ') || t('No fields linked')}{pv.acres ? ` · ${pv.acres.toFixed(0)} ac` : ''}</p>
        </div>

        <PivotDial direction={direction} startDeg={startDeg === '' ? null : Number(startDeg)} stopDeg={stop === 'position' && stopDeg !== '' ? Number(stopDeg) : null}
          stop={stop} starting={starting} disabled={saving} onStart={save} onFlip={() => setDirection(direction === 'forward' ? 'reverse' : 'forward')} />

        <div className="ton-dir" role="group" aria-label="Direction">
          <button type="button" className={direction === 'reverse' ? 'on' : ''} onClick={() => setDirection('reverse')}><span aria-hidden>↺</span> {t('Reverse')}</button>
          <button type="button" className={direction === 'forward' ? 'on' : ''} onClick={() => setDirection('forward')}>{t('Forward')} <span aria-hidden>↻</span></button>
        </div>

        <div className="ton-pct">
          <button type="button" aria-label="Lower percent timer" onClick={() => setPct(Math.max(5, pct - 5))}>−</button>
          <div><b>{pct}<small>%</small></b><span>{t('Percent timer')}</span></div>
          <button type="button" aria-label="Raise percent timer" onClick={() => setPct(Math.min(100, pct + 5))}>+</button>
        </div>

        <div className="ton-sum">
          <div><b>{t(stop === 'lap' ? 'One lap' : stop === 'keep' ? 'Keep going' : stopDeg !== '' ? `Stop at ${stopDeg}°` : 'Stop at a spot')}</b><span>{t(pass ? `about ${fmtHours(stop === 'lap' || !toStop ? pass : toStop)}` : 'lap time not known yet')}</span></div>
          <div><b>{perPass !== null ? `${perPass.toFixed(2)} in` : '–'}</b><span>{t('per lap')}</span></div>
          <div><b>{back && stop !== 'keep' ? fmtClockDay(back) : '–'}</b><span>{t(stop === 'keep' ? 'no stop set' : 'back around')}</span></div>
        </div>
        <p className="note ton-note">{t('Starting {w}', { w: when === 'now' ? t('now') : fmtWhen(new Date(at).toISOString()) })} · {t('end gun on')}{pv.lapHours100 && !pv.pivot.profile.hoursPerRev100 ? ` · ${t('lap time learned from past laps')}` : ''}{!f ? ` · ${t('no flow rate yet, so inches are unknown')}` : ''}</p>

        {!more ? <button type="button" className="ton-more" onClick={() => setMore(true)}>{t('Started earlier, other stop point, or a note')}</button> : (
          <div className="card form">
            <div className="row"><label>{t('When')}</label><Seg value={when} options={[['now', t('Now')], ['earlier', t('Earlier')]]} onChange={setWhen} /></div>
            {when === 'earlier' && <div className="row"><label>{t('Started at')}</label><input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>}
            <div className="row"><label>{t('Stop')}</label><Seg value={stop} options={[['lap', t('One lap')], ['position', t('At a spot')], ['keep', t('Keep going')]]} onChange={setStop} /></div>
            {stop === 'position' && <>
              <div className="row"><label>{t('Starting at (°)')}</label><input type="number" inputMode="numeric" min={0} max={359} value={startDeg} onChange={(e) => setStartDeg(e.target.value)} style={{ width: 80 }} /></div>
              <div className="row"><label>{t('Stop at (°)')}</label><input type="number" inputMode="numeric" min={0} max={359} value={stopDeg} onChange={(e) => setStopDeg(e.target.value)} style={{ width: 80 }} /></div>
            </>}
            <div className="row"><label>{t('Note')}</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Optional')} /></div>
          </div>
        )}
      </Sheet>
    )
  }

  if (mode === 'off') {
    const onEntry = running ? state.entries.find((e) => e.id === running.entryIds[0]) : undefined
    const rDir = (running?.direction as 'forward' | 'reverse') ?? 'forward'
    const doneDeg = rPass && ranH !== null ? (ranH / rPass) * 360 : 0
    const pickAround = (v: boolean) => { setAround(v); setAskAround(false) }
    return (
      <Sheet onClose={onClose}>
        <div className="ton-head">
          <h2>{pv.pivot.name}</h2>
          <p className="sub">{pv.fields.map((x) => x.name).join(', ') || t('No fields linked')}{pv.acres ? ` · ${pv.acres.toFixed(0)} ac` : ''}</p>
        </div>

        <PivotDial variant="off" direction={rDir} startDeg={onEntry?.startDeg ?? null} stopDeg={onEntry?.stopDeg ?? null} stop={(running?.plannedStop as PlannedStop) ?? 'lap'}
          doneDeg={doneDeg} starting={starting} disabled={saving} onStart={save} />

        <p className={`ton-ask ${askAround ? 'show' : ''}`}>{t('Did it make it around?')}</p>
        <div className={`ton-dir ton-around ${askAround ? 'ask' : ''}`} role="group" aria-label="Did it make it around">
          <button type="button" className={pick === true ? 'on' : ''} onClick={() => pickAround(true)}>{t('Made it around')}</button>
          <button type="button" className={pick === false ? 'on' : ''} onClick={() => pickAround(false)}>{t('Stopped part way')}</button>
        </div>

        {running ? <div className="ton-sum">
          <div><b>{fmtClockDay(running.start!)}</b><span>{t('on since')}</span></div>
          <div><b>{ranH !== null ? fmtHours(ranH) : '–'}</b><span>{rPass ? `of a ${fmtHours(rPass)} lap` : 'running'}</span></div>
          <div><b>{f && pv.acres && ranH !== null ? `${inchesFrom(f.gpm, ranH, pv.acres).toFixed(2)} in` : '–'}</b><span>{t('put on')}</span></div>
        </div> : <div className="calc warn">{t('No ON logged for this pivot. The OFF will be saved and listed as a gap to fill.')}</div>}
        <p className="note ton-note">{t('Stopping {w}', { w: when === 'now' ? t('now') : fmtWhen(new Date(at).toISOString()) })}{running ? ` · ${running.direction ?? ''} at ${running.percentTimer ?? '?'}%` : ''}{guess !== null && around === null ? ` · ${t('"made it around" guessed from lap time, tap to change')}` : ''}</p>

        {!more ? <button type="button" className="ton-more" onClick={() => setMore(true)}>{t('Stopped earlier, or add a note')}</button> : (
          <div className="card form">
            <div className="row"><label>{t('When')}</label><Seg value={when} options={[['now', t('Now')], ['earlier', t('Earlier')]]} onChange={setWhen} /></div>
            {when === 'earlier' && <div className="row"><label>{t('Stopped at')}</label><input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>}
            <div className="row"><label>{t('Note')}</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Optional')} /></div>
          </div>
        )}
      </Sheet>
    )
  }

  return (
    <Sheet onClose={onClose}>
      <h2>Log a past run · {pv.pivot.name}</h2>
      <p className="sub">{pv.fields.map((x) => x.name).join(', ') || t('No fields linked')}{pv.acres ? ` · ${pv.acres.toFixed(0)} ac` : ''}</p>

      <div className="card form">
        <div className="row"><label>{t('Started')}</label><input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} /></div>
        <div className="row"><label>{t('Stopped')}</label><input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
        <div className="row"><label>{t('Direction')}</label><Seg value={direction} options={[['forward', t('Forward')], ['reverse', t('Reverse')]]} onChange={setDirection} /></div>
        <div className="row"><label>{t('Percent timer')}</label><input type="number" inputMode="numeric" min={1} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))} style={{ width: 80 }} /></div>
        <div className="row"><label>{t('Made it around?')}</label><Seg value={around === null ? '' : around ? 'y' : 'n'} options={[['y', t('Made it around')], ['n', t('Stopped part way')]]} onChange={(v) => setAround(v === 'y')} /></div>
        <div className="row"><label>{t('Note')}</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Optional')} /></div>
      </div>

      <button className="cta" disabled={saving} onClick={save}>{t('Save run')}</button>
      <button className="cta sec2" onClick={onClose}>{t('Cancel')}</button>
    </Sheet>
  )
}

const fmtClockDay = (iso: string) => {
  const d = new Date(iso)
  const day = d.toDateString() === new Date().toDateString() ? t('Today') : d.toLocaleDateString(locale(), { weekday: 'short' })
  return `${day} ${d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' })}`
}

/** The pivot seen from above: arm, towers, end gun and the path it will water. The hub is the start button. */
function PivotDial({ direction, startDeg, stopDeg, stop, starting, disabled, onStart, onFlip, variant = 'on', doneDeg = 0 }: {
  direction: 'forward' | 'reverse'; startDeg: number | null; stopDeg: number | null; stop: PlannedStop
  starting: boolean; disabled: boolean; onStart: () => void; onFlip?: () => void
  variant?: 'on' | 'off'; doneDeg?: number // off: how far the arm has gone since it started
}) {
  const C = 130, R = 112
  const a0 = startDeg ?? 0
  const sign = direction === 'forward' ? 1 : -1
  // Sweep to show: whole circle for one lap or keep going, the arc to the stop spot otherwise.
  const sweep = stop === 'position' && stopDeg !== null ? (((stopDeg - a0) * sign) % 360 + 360) % 360 || 360 : 360
  const pt = (deg: number, r: number) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)]
  const [x1, y1] = pt(a0, R - 8), [x2, y2] = pt(a0 + sign * Math.min(sweep, 359.9), R - 8)
  const arc = `M${x1},${y1} A${R - 8},${R - 8} 0 ${sweep > 180 ? 1 : 0} ${sign > 0 ? 1 : 0} ${x2},${y2}`
  const [ax, ay] = pt(a0 + sign * 26, R + 10)
  const done = Math.min(doneDeg, 359.9)
  const armDeg = variant === 'off' ? a0 + sign * done : a0
  const [wx, wy] = pt(armDeg, R - 8)
  const wet = `M${x1},${y1} A${R - 8},${R - 8} 0 ${done > 180 ? 1 : 0} ${sign > 0 ? 1 : 0} ${wx},${wy}`
  const towers = [0.3, 0.52, 0.74, 0.94]
  return (
    <div className={`ton-dial ${variant} ${starting ? 'go' : ''} ${direction}`}>
      <svg viewBox="0 0 260 260" aria-hidden>
        <defs>
          <radialGradient id="tonField" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="var(--leaf)" stopOpacity=".10" />
            <stop offset="1" stopColor="var(--leaf)" stopOpacity=".30" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={R} fill="url(#tonField)" stroke="var(--sep)" />
        {[0.3, 0.52, 0.74].map((k) => <circle key={k} cx={C} cy={C} r={R * k} fill="none" stroke="var(--sep)" strokeDasharray="2 5" />)}
        <path d={arc} fill="none" stroke="var(--water)" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 9" opacity=".75" />
        {variant === 'off' && done > 1 && <path d={wet} fill="none" stroke="var(--water)" strokeWidth="9" strokeLinecap="round" opacity=".55" />}
        {stop === 'position' && stopDeg !== null && (() => { const [sx, sy] = pt(stopDeg, R); return <line x1={C} y1={C} x2={sx} y2={sy} stroke="var(--coral)" strokeWidth="2" strokeDasharray="4 4" /> })()}
        <g className="ton-arm" style={{ transformOrigin: `${C}px ${C}px`, transform: `rotate(${armDeg}deg)` }}>
          <g className="ton-arm-spin" style={{ transformOrigin: `${C}px ${C}px` }}>
            <rect x={C - 2.5} y={C - R + 2} width="5" height={R - 2} rx="2.5" fill="var(--fg)" opacity=".85" />
            {towers.map((k) => <circle key={k} cx={C} cy={C - R * k} r="5" fill="var(--card)" stroke="var(--fg)" strokeWidth="2" />)}
            <path className="ton-gun" d={`M${C},${C - R + 2} l-14,-14 a20,20 0 0 1 28,0 z`} fill="var(--water)" opacity=".55" />
            <g className="ton-spray">{[0.38, 0.6, 0.82].map((k) => <circle key={k} cx={C + 9} cy={C - R * k} r="2.4" fill="var(--water)" />)}</g>
          </g>
        </g>
        {onFlip && <g className="ton-flip" onClick={onFlip} style={{ cursor: 'pointer', pointerEvents: 'all' }}>
          <circle cx={ax} cy={ay} r="15" fill="var(--card)" stroke="var(--sep)" />
          <text x={ax} y={ay + 6} textAnchor="middle" fontSize="18" fill="var(--water)">{direction === 'forward' ? '↻' : '↺'}</text>
        </g>}
      </svg>
      <button type="button" className="ton-hub" disabled={disabled} onClick={onStart} aria-label={t(variant === 'off' ? 'Stop the pivot now' : 'Start the pivot now')}>
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden><path d="M12 3v8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><path d="M7.05 6.05a7 7 0 1 0 9.9 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
        <span>{t(variant === 'off' ? (starting ? 'Stopped' : 'Stop') : starting ? 'Running' : 'Start')}</span>
      </button>
    </div>
  )
}
