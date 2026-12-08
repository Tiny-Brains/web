// Season certificate page at /models/:id/certificate?season=<slug> (Tiny-Brains/web#3).
//
// Two layouts of the same certificate:
// - A4 landscape, for screen inspection, print, and "Save as PDF" (the only layout printed);
// - A 1200×630 share card matching the og:image social preview dimensions.
//
// The TinyBrains circuit mark is derived from "Ai Brain" by Rizqi Auliya, from the Noun Project
// (https://thenounproject.com/icon/ai-brain-7276116/), under CC BY 3.0
// (https://creativecommons.org/licenses/by/3.0/).

import { Link, useParams } from 'react-router-dom'
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { api, type Ladder, type ModelCertificate, type WeightClass } from '../api'
import { usePlatform } from '../providers/platform-context'
import { useSelection } from '../lib/selection'
import { modelCertificatePath, modelPath } from '../lib/paths'
import { useApi } from '../lib/useApi'
import { cx } from '../lib/cx'
import { bytes, initials, longDate, micros, num, ordinal } from '../lib/format'
import { qrSvgPath } from '../lib/qr'
import { fill } from '../lib/copy'
import { useCopy } from '../lib/lang'
import en from '../../copy/en-GB/certificate.json'
import enCommon from '../../copy/en-GB/common.json'
import { Shell } from '../components/Shell'
import { AskForHelp } from '../components/Help'
import { Logo } from '../components/Logo'
import { Permalink } from '../components/Permalink'
import { Breadcrumbs, Icon, Notice, Rich, Segmented, Skeleton } from '../components/ui'

type CertViewMode = 'a4' | 'card'
type IssuedCert = Extract<ModelCertificate, { issued: true }>
type CertCopy = typeof en
type CommonCopy = typeof enCommon

export default function Certificate() {
  const { id = '' } = useParams()
  return <CertificateRoute id={id} key={id} />
}

function CertificateRoute({ id }: { id: string }) {
  const T = useCopy('certificate', en)
  const sel = useSelection()
  const { priv: privFor, seasonsLoading } = usePlatform()
  const priv = privFor(sel.season)
  const result = useApi(
    `model-cert:${id}:${sel.season ?? ''}:${priv}`,
    () => api.modelCertificate(id, sel.season, priv),
    !seasonsLoading,
  )

  if (seasonsLoading || result.state === 'loading') return <CertificateSkeleton />
  const kind = result.state === 'error' && result.error.code === 'unknown_season' ? 'season' : 'model'
  return (
    <Permalink result={result} kind={kind} label={T.loading}>
      {(cert) => <CertificateView cert={cert} />}
    </Permalink>
  )
}

function CertificateView({ cert }: { cert: ModelCertificate }) {
  const T = useCopy('certificate', en)
  const common = useCopy('common', enCommon)
  const sel = useSelection()

  const modelHref = sel.href(modelPath(cert.model_id), cert.season ? { season: cert.season } : undefined)
  const leaderboardHref = sel.href('/leaderboard', cert.season ? { season: cert.season } : undefined)

  if (!cert.issued) {
    const seasonLabel = cert.season_name ?? cert.season ?? cert.game_name
    const title =
      cert.reason === 'season_not_closed'
        ? T.pending.notClosedTitle
        : cert.reason === 'not_entered'
          ? T.pending.notEnteredTitle
          : T.pending.noVersionTitle
    const body =
      cert.reason === 'season_not_closed'
        ? T.pending.notClosedBody
        : cert.reason === 'not_entered'
          ? T.pending.notEnteredBody
          : T.pending.noVersionBody

    const pendingTitle = fill(title, { model: cert.model, season: seasonLabel })
    return (
      <Shell title={pendingTitle} season={cert.season ?? undefined}>
        <div className="wrap cert-wrap stack">
          <Breadcrumbs
            items={[
              { label: T.crumbs.models, to: leaderboardHref, icon: 'i-leaderboard' },
              { label: cert.model, to: modelHref },
              { label: T.loading },
            ]}
          />
          <Notice tone={cert.reason === 'season_not_closed' ? 'info' : 'warn'} title={pendingTitle}>
            <p>{fill(body, { model: cert.model, season: seasonLabel })}</p>
            <p className="cert-pending-act">
              <Link className="btn" to={modelHref}>
                {T.pending.backToModel}
              </Link>
            </p>
          </Notice>
        </div>
      </Shell>
    )
  }

  return <IssuedCertificate cert={cert} modelHref={modelHref} leaderboardHref={leaderboardHref} common={common} />
}

function classNameOf(cls: WeightClass | Ladder | null, classes: CommonCopy['classes']): string {
  if (!cls) return '—'
  const val = Object.hasOwn(classes, cls) ? classes[cls as keyof typeof classes] : null
  return typeof val === 'string' ? val : cls.charAt(0).toUpperCase() + cls.slice(1)
}

function classHueVar(cls: WeightClass | Ladder | null): string {
  if (!cls || cls === 'open') return 'var(--accent)'
  return `var(--${cls}, var(--accent))`
}

function medalName(place: number, T: CertCopy): string {
  if (place === 1) return T.medal.place1
  if (place === 2) return T.medal.place2
  return T.medal.place3
}

function medalColour(place: number): string {
  if (place === 1) return 'var(--accent)'
  if (place === 2) return 'var(--muted)'
  return 'var(--cerebellum)'
}

function renderOrd(n: number | null | undefined): ReactNode {
  if (n === null || n === undefined) return '—'
  const txt = ordinal(n)
  const m = /^(\d+)([a-zA-Z]+)$/.exec(txt)
  if (!m) return txt
  return (
    <>
      {m[1]}
      <sup>{m[2]}</sup>
    </>
  )
}

function CircuitCorner({ pos }: { pos: 'tl' | 'br' }) {
  return (
    <svg className={cx('cert-corner', pos)} viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="var(--frontal)" d="M6 100V30l24-24h70" />
        <path stroke="var(--parietal)" d="M16 100V44l12-12h22l10-10h18" />
        <path stroke="var(--temporal)" d="M26 100V60l10-10h14" />
        <path stroke="var(--occipital)" d="M36 100V78l8-8" />
        <path stroke="var(--cerebellum)" d="M44 16h18l6 6" />
      </g>
      <g strokeWidth="1.4" fill="var(--bg)">
        <circle cx="78" cy="22" r="3" stroke="var(--parietal)" />
        <circle cx="53" cy="50" r="3" stroke="var(--temporal)" />
        <circle cx="46.2" cy="67.8" r="3" stroke="var(--occipital)" />
        <circle cx="70.2" cy="24.2" r="3" stroke="var(--cerebellum)" />
      </g>
    </svg>
  )
}

function CertSeal({
  place,
  ladderLabel,
  seasonName,
  T,
  idSuffix,
}: {
  place: number
  ladderLabel: string
  seasonName: string
  T: CertCopy
  idSuffix: string
}) {
  const col = medalColour(place)
  const first = place === 1
  const name = medalName(place, T)
  const ordText = ordinal(place)
  const m = /^(\d+)([a-zA-Z]+)$/.exec(ordText)
  const ring = fill(T.header.ring, { season: seasonName.toUpperCase(), ladder: ladderLabel.toUpperCase() })
  const ringId = `cert-seal-ring-${place}-${idSuffix}`

  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const r1 = 88
    const r2 = i % 6 === 0 ? 82 : 85
    return {
      x1: (100 + r1 * Math.cos(a)).toFixed(2),
      y1: (100 + r1 * Math.sin(a)).toFixed(2),
      x2: (100 + r2 * Math.cos(a)).toFixed(2),
      y2: (100 + r2 * Math.sin(a)).toFixed(2),
    }
  })

  return (
    <svg
      className="cert-seal"
      viewBox="0 0 200 200"
      role="img"
      aria-label={fill(T.medal.aria, { ord: ordText, name, ladder: ladderLabel })}
    >
      <defs>
        <path id={ringId} d="M100 100m-71 0a71 71 0 1 1 142 0a71 71 0 1 1-142 0" />
      </defs>
      <circle cx="100" cy="100" r="96" fill="var(--surface)" stroke={col} strokeWidth="2" />
      <g stroke={col} strokeWidth="1.2" opacity=".8">
        {ticks.map((tk, idx) => (
          <line key={idx} x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} />
        ))}
      </g>
      <text fontSize="10.5" fontWeight="650" letterSpacing="2.2" fill={col}>
        <textPath href={`#${ringId}`} textLength="438" lengthAdjust="spacing">
          {ring}
        </textPath>
      </text>
      <circle cx="100" cy="100" r="58" fill={first ? col : 'var(--surface-raised)'} stroke={col} strokeWidth="2" />
      <text x="100" y="108" textAnchor="middle" fontSize={m ? '58' : '42'} fontWeight="800" letterSpacing="-2" fill={first ? 'var(--accent-ink)' : col}>
        {m ? (
          <>
            {m[1]}
            <tspan fontSize="22" dy="-26" fontWeight="700">
              {m[2]}
            </tspan>
          </>
        ) : (
          ordText
        )}
      </text>
      <text x="100" y="134" textAnchor="middle" fontSize="11.5" fontWeight="700" letterSpacing="2" fill={first ? 'var(--accent-ink)' : 'var(--ink)'}>
        {name.toUpperCase()}
      </text>
      <text x="100" y="148" textAnchor="middle" fontSize="7" fontWeight="600" fill={first ? 'var(--accent-ink)' : 'var(--ink)'}>
        {T.medal.ownerPodium}
      </text>
    </svg>
  )
}

function CertAvatar({ cert }: { cert: IssuedCert }) {
  const [failed, setFailed] = useState(false)
  const showImg = cert.owner_avatar_url && !failed
  return (
    <span className="cert-avatar" aria-hidden="true">
      {showImg ? (
        <img src={cert.owner_avatar_url ?? undefined} alt="" onError={() => setFailed(true)} referrerPolicy="no-referrer" />
      ) : (
        initials(cert.owner_display_name, cert.owner_handle).toUpperCase()
      )}
    </span>
  )
}

function QrCode({ url, label }: { url: string; label: string }) {
  const qr = qrSvgPath(url)
  if (!qr) return null
  return (
    <svg viewBox={`0 0 ${qr.viewSize} ${qr.viewSize}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <rect width={qr.viewSize} height={qr.viewSize} fill="var(--ink)" />
      <path d={qr.d} fill="var(--bg)" />
    </svg>
  )
}

function IssuedCertificate({
  cert,
  modelHref,
  leaderboardHref,
  common,
}: {
  cert: IssuedCert
  modelHref: string
  leaderboardHref: string
  common: CommonCopy
}) {
  const T = useCopy('certificate', en)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [view, setView] = useState<CertViewMode>('a4')

  useEffect(() => {
    if (copyState !== 'copied') return
    const timer = setTimeout(() => setCopyState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copyState])

  const clsStanding = cert.class_standing
  const clsName = classNameOf(cert.class ?? clsStanding?.ladder ?? null, common.classes)
  const hue = classHueVar(cert.class ?? clsStanding?.ladder ?? null)

  // Standings include every ranked model. The frozen podium determines both the seal and tier.
  const openRank = cert.open.rank
  const classRank = clsStanding?.rank ?? null

  // Medal seal for podium place: Open podium first, else class podium
  const medal =
    !cert.baseline && cert.open.podium_place !== null
      ? { place: cert.open.podium_place, ladderLabel: T.header.openLadder }
      : !cert.baseline && clsStanding?.podium_place != null
        ? { place: clsStanding.podium_place, ladderLabel: fill(T.header.classLadder, { cls: clsName }) }
        : null

  const tierTitle = medal ? T.tiers.achievement : T.tiers.participation
  const permalinkPath = modelCertificatePath(cert.model_id, cert.game, cert.season)
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const fullPermalink = `${origin}${permalinkPath}`
  const shortLink = fullPermalink.replace(/^https?:\/\//, '')

  const copyPermalink = async () => {
    try {
      await navigator.clipboard.writeText(fullPermalink)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  const ranked = openRank !== null && classRank !== null
  const singleStanding = classRank !== null && clsStanding
    ? { place: ordinal(classRank), field: num(clsStanding.field), ladder: fill(T.header.classLadder, { cls: clsName }) }
    : openRank !== null
      ? { place: ordinal(openRank), field: num(cert.open.field), ladder: T.header.openLadder }
      : null
  const whereEl = (
    <em>
      {cert.game_name} · {cert.season_name}
    </em>
  )

  const { played, won, drawn, lost } = cert.record
  const denom = Math.max(played, 1)
  const winPct = `${((won / denom) * 100).toFixed(2)}%`
  const drawPct = `${((drawn / denom) * 100).toFixed(2)}%`
  const lossPct = `${((lost / denom) * 100).toFixed(2)}%`

  const ownerPrimary = cert.owner_display_name || cert.owner_handle
  const closedText = fill(T.header.seasonClosed, { date: longDate(cert.season_closed_at) })

  const modelHeader = (
    <div className="cert-model-row">
      <h1 className="cert-model">{cert.model}</h1>
      <span className="cert-chip ver">{fill(T.header.version, { v: cert.version })}</span>
      {cert.class ? (
        <span className="cert-chip cls" style={{ '--k': hue } as CSSProperties}>
          {clsName}
        </span>
      ) : null}
    </div>
  )

  const byline = (
    <p className="cert-by">
      <CertAvatar cert={cert} />
      <span>
        {T.header.builtBy} <strong>{ownerPrimary}</strong>{' '}
        <span className="cert-handle">@{cert.owner_handle}</span>
        {cert.baseline ? ` · ${T.header.baseline}` : null}
      </span>
    </p>
  )

  const rankTiles = (
    <div className="cert-ranks">
      <div className="cert-rank" style={{ '--k': 'var(--accent)' } as CSSProperties}>
        <div className="cert-ord">{renderOrd(openRank)}</div>
        <div className="cert-of">{openRank !== null ? fill(T.standings.of, { field: num(cert.open.field) }) : T.standings.unranked}</div>
        <div className="cert-where">{T.standings.open}</div>
      </div>
      {clsStanding ? (
        <div className="cert-rank" style={{ '--k': hue } as CSSProperties}>
          <div className="cert-ord">{renderOrd(classRank)}</div>
          <div className="cert-of">
            {classRank !== null ? fill(T.standings.of, { field: num(clsStanding.field) }) : T.standings.unranked}
          </div>
          <div className="cert-where">{fill(T.standings.class, { cls: clsName })}</div>
        </div>
      ) : null}
    </div>
  )

  return (
    <Shell title={fill(T.title, { model: cert.model, tier: tierTitle, season: cert.season_name })} season={cert.season}>
      <div className="wrap cert-wrap stack">
        <div className="cert-toolbar">
          <Breadcrumbs
            items={[
              { label: T.crumbs.models, to: leaderboardHref, icon: 'i-leaderboard' },
              { label: cert.model, to: modelHref },
              { label: T.loading },
            ]}
          />
          <div className="cert-actions">
            <Segmented
              label={T.actions.viewLabel}
              value={view}
              onChange={(k) => setView(k as CertViewMode)}
              items={[
                { key: 'a4', label: T.actions.viewA4 },
                { key: 'card', label: T.actions.viewCard },
              ]}
            />
            <Link className="btn" to={modelHref}>
              {T.actions.viewModel}
            </Link>
            <button type="button" className="btn" onClick={copyPermalink}>
              <Icon id="i-link" />
              {copyState === 'copied' ? T.actions.copied : T.actions.copyLink}
            </button>
            <button type="button" className="btn primary" onClick={() => window.print()}>
              <Icon id="i-trophy" />
              {T.actions.print}
            </button>
          </div>
        </div>

        {copyState === 'failed' ? (
          <div className="cert-copy-error">
            <Notice tone="bad" title={T.actions.copyFailed}>
              <p>{fullPermalink}</p>
              <AskForHelp />
            </Notice>
          </div>
        ) : null}

        <div className="cert-stage">
          {/* A4 Landscape Sheet — always printed by @media print */}
          <article className={cx('cert-sheet cert-a4', view !== 'a4' && 'is-hidden-screen')} data-theme="dark" aria-label={tierTitle}>
            <div className="cert-frame">
              <CircuitCorner pos="tl" />
              <div className="cert-watermark" aria-hidden="true">
                <Logo />
              </div>

              <header className="cert-head">
                <div>
                  <div className="cert-brand">
                    <Logo />
                    <span className="cert-wordmark">
                      <Rich text={common.site.wordmark} />
                    </span>
                  </div>
                  <p className="cert-tagline">{T.header.tagline}</p>
                </div>
                <div className="cert-season">
                  <strong>
                    {cert.game_name} · {cert.season_name}
                  </strong>
                  <span>{closedText}</span>
                </div>
              </header>

              <div className="cert-main">
                <div className="cert-main-text">
                  <p className="cert-eyebrow">{tierTitle}</p>
                  <p className="cert-lede">{T.header.lede}</p>
                  {modelHeader}
                  {byline}
                  <p className="cert-statement">
                    {ranked && clsStanding ? (
                      <Rich
                        text={medal ? T.statement.achievement : T.statement.participation}
                        vars={{
                          clsRank: ordinal(classRank),
                          clsField: num(clsStanding.field),
                          cls: clsName,
                          openRank: ordinal(openRank),
                          openField: num(cert.open.field),
                          openLadder: T.header.openLadder,
                          where: whereEl,
                        }}
                      />
                    ) : (
                      <Rich
                        text={singleStanding ? T.statement.single : T.statement.unranked}
                        vars={{ ...singleStanding, where: whereEl }}
                      />
                    )}
                  </p>
                </div>
                <div className="cert-seal-slot">
                  {medal ? <CertSeal place={medal.place} ladderLabel={medal.ladderLabel} seasonName={cert.season_name} T={T} idSuffix="a4" /> : null}
                </div>
              </div>

              <div className="cert-metrics">
                <section className="cert-panel">
                  <p className="cert-label">{T.standings.heading}</p>
                  {rankTiles}
                </section>

                <section className="cert-panel">
                  <p className="cert-label">{T.record.heading}</p>
                  {played > 0 ? (
                    <>
                      <div className="cert-record-top">
                        <b>{num(played)}</b>
                        <span>{T.record.played}</span>
                      </div>
                      <div className="cert-bar" role="img" aria-label={fill(T.record.barLabel, { won, drawn, lost })}>
                        {won > 0 ? <i className="w" style={{ width: winPct }} /> : null}
                        {drawn > 0 ? <i className="d" style={{ width: drawPct }} /> : null}
                        {lost > 0 ? <i className="l" style={{ width: lossPct }} /> : null}
                      </div>
                      <dl className="cert-wdl">
                        <div style={{ '--c': 'var(--success)' } as CSSProperties}>
                          <dt>{T.record.won}</dt>
                          <dd>{num(won)}</dd>
                        </div>
                        <div style={{ '--c': 'var(--stem)' } as CSSProperties}>
                          <dt>{T.record.drawn}</dt>
                          <dd>{num(drawn)}</dd>
                        </div>
                        <div style={{ '--c': 'var(--danger)' } as CSSProperties}>
                          <dt>{T.record.lost}</dt>
                          <dd>{num(lost)}</dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <p className="muted">{T.record.noMatches}</p>
                  )}
                </section>

                <section className="cert-panel">
                  <p className="cert-label">{T.specs.heading}</p>
                  <dl className="cert-spec">
                    <div>
                      <dt>{T.specs.weightClass}</dt>
                      <dd className={cert.class ? 'cls' : undefined} style={{ '--k': hue } as CSSProperties}>
                        {cert.class ? clsName : T.specs.none}
                      </dd>
                    </div>
                    <div>
                      <dt>{T.specs.size}</dt>
                      <dd>{bytes(cert.size_bytes)}</dd>
                    </div>
                    <div>
                      <dt>{T.specs.params}</dt>
                      <dd>{cert.param_count !== null ? num(cert.param_count) : T.specs.none}</dd>
                    </div>
                    <div>
                      <dt>{T.specs.memory}</dt>
                      <dd>{cert.memory_bytes ? bytes(cert.memory_bytes) : T.specs.memoryNone}</dd>
                    </div>
                    <div>
                      <dt>{T.specs.infer}</dt>
                      <dd>{cert.infer_us !== null ? micros(cert.infer_us) : T.specs.none}</dd>
                    </div>
                    <div>
                      <dt>{T.specs.version}</dt>
                      <dd>{fill(T.header.version, { v: cert.version })}</dd>
                    </div>
                  </dl>
                </section>
              </div>

              <footer className="cert-foot">
                <div>
                  <dl className="cert-verify">
                    <Fragment>
                      <dt>{T.verify.verify}</dt>
                      <dd className="url">{fullPermalink}</dd>
                    </Fragment>
                    {cert.weights_hash ? (
                      <Fragment>
                        <dt>{T.verify.weights}</dt>
                        <dd className="hash">{cert.weights_hash}</dd>
                      </Fragment>
                    ) : null}
                    <Fragment>
                      <dt>{T.verify.certificate}</dt>
                      <dd className="hash">{cert.version_id}</dd>
                    </Fragment>
                  </dl>
                  <p className="cert-issued">
                    {fill(T.verify.issued, { season: cert.season_name })} {T.verify.attribution}
                  </p>
                </div>
                <div className="cert-qr">
                  <div className="cert-qr-code">
                    <QrCode url={fullPermalink} label={fill(T.verify.qrLabel, { url: fullPermalink })} />
                  </div>
                  <span>{T.verify.scan}</span>
                </div>
              </footer>
            </div>
          </article>

          {/* 1200×630 Share Card preview */}
          <article className={cx('cert-sheet cert-card', view !== 'card' && 'is-hidden-screen')} data-theme="dark" aria-label={T.actions.viewCard}>
            <div className="cert-frame">
              <CircuitCorner pos="tl" />
              {!medal ? (
                <div className="cert-watermark" aria-hidden="true">
                  <Logo />
                </div>
              ) : null}
              <header className="cert-head">
                <div className="cert-brand">
                  <Logo />
                  <span className="cert-wordmark">
                    <Rich text={common.site.wordmark} />
                  </span>
                </div>
                <div className="cert-season">
                  <strong>
                    {cert.game_name} · {cert.season_name}
                  </strong>
                  <span>{closedText}</span>
                </div>
              </header>

              <div className="cert-main-text">
                <p className="cert-eyebrow">{tierTitle}</p>
                {modelHeader}
                {byline}
                <p className="cert-statement">
                  {ranked && clsStanding
                    ? fill(T.statement.cardRanks, {
                        clsRank: ordinal(classRank),
                        clsField: num(clsStanding.field),
                        cls: clsName,
                        openRank: ordinal(openRank),
                        openField: num(cert.open.field),
                      })
                    : singleStanding
                      ? fill(T.statement.cardSingle, singleStanding)
                      : fill(T.statement.unranked, { where: `${cert.game_name} · ${cert.season_name}` })}
                </p>
                <p className="cert-recordline">
                  {fill(T.statement.cardRecord, {
                    played: num(played),
                    won: num(won),
                    drawn: num(drawn),
                    lost: num(lost),
                    size: bytes(cert.size_bytes),
                  })}
                </p>
              </div>

              <div className="cert-side">
                {medal ? <CertSeal place={medal.place} ladderLabel={medal.ladderLabel} seasonName={cert.season_name} T={T} idSuffix="card" /> : rankTiles}
              </div>

              <footer className="cert-foot">
                <span>{T.verify.cardPrompt}</span>
                <span className="cert-foot-url">{shortLink}</span>
                <span className="cert-foot-credit">{T.verify.attribution}</span>
              </footer>
            </div>
          </article>
        </div>
      </div>
    </Shell>
  )
}

function CertificateSkeleton() {
  const T = useCopy('certificate', en)
  return (
    <Shell title={T.loading}>
      <div className="wrap cert-wrap stack" role="status" aria-label={T.loading}>
        <Skeleton w={240} h={16} />
        <Skeleton w="100%" h={540} />
      </div>
    </Shell>
  )
}
