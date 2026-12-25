import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, FastForward, Gavel, ListOrdered, Megaphone, Wallet, Minus, Pause, Play, Plus, Redo2, RotateCcw, Search, Square, Undo2, X, XCircle } from 'lucide-react';
import { Button, EmptyState, Modal, PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import { money, stepDown, stepFor } from '../../lib/format.js';
import { parseLakhs } from '../../lib/excel.js';
import { CALL_STAGES, remainingOf, useCall, useServerNow } from '../../lib/live.js';
import { MessageModal, PurseModal } from './OrgTools.jsx';

export function LotPicker({ open, onClose, room, onPick }) {
  const swapping = room.isRoom && !!room.currentLot;
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = room.pending.filter((l) => !term || l.name.toLowerCase().includes(term) || (l.country || '').toLowerCase().includes(term) || (l.role || '').toLowerCase().includes(term));
    const map = new Map();
    list.forEach((l) => { const k = l.set || 'Main'; if (!map.has(k)) map.set(k, []); map.get(k).push(l); });
    return [...map.entries()];
  }, [room.pending, q]);
  return (
    <Modal open={open} onClose={onClose} title={swapping ? `Put up a different player instead of ${room.currentLot.name}` : 'Choose the next player'} wide>
      <div className="input-affix" style={{ marginBottom: 16 }}>
        <span className="affix"><Search /></span>
        <input className="input" autoFocus placeholder="Search by name, country or role" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={ListOrdered} title={room.pending.length ? 'No players match' : 'No players waiting'}>
          {room.pending.length ? 'Try another name.' : room.unsold.length ? 'Re-run the unsold players to bring them back.' : 'Everyone has been through the auction.'}
        </EmptyState>
      ) : groups.map(([set, list]) => (
        <div key={set} className="lv-picker-group">
          <div className="lv-picker-set">{set} <span className="muted">· {list.length}</span></div>
          {list.map((l) => (
            <button key={l.id} type="button" className="lv-picker-row" onClick={() => onPick(l.id)}>
              <PlayerPhoto src={l.imageUrl} name={l.name} size={36} />
              <span className="grow truncate"><strong>{l.name}</strong> <span className="muted small">{l.role} · {l.country}{l.overseas ? ' · Overseas' : ''}{l.round > 1 ? ` · Round ${l.round}` : ''}</span></span>
              <span className="num">{money(l.basePrice)}</span>
            </button>
          ))}
        </div>
      ))}
    </Modal>
  );
}

export function ShortcutsHelp({ open, onClose, isOrganiser, isTeam, isRoom }) {
  const rows = [
    ...(isTeam ? [['Space or B', 'Bid the next amount']] : []),
    ...(isOrganiser && isRoom ? [
      ['N', 'Open the next player'],
      ['+ or ↑', 'Raise the price one step'],
      ['G', 'Going once, going twice… for the team you picked'],
      ['Esc', 'Stop the call'],
      ['− or ↓', 'Lower the price one step'],
      ['U', 'Mark unsold'],
    ] : []),
    ...(isOrganiser && !isRoom ? [
      ['N', 'Open the next player'],
      ['S', 'Sell to the highest bidder'],
      ['U', 'Mark unsold'],
      ['Z', 'Undo the last bid'],
      ['1 – 9', 'Bid for team 1 to 9'],
    ] : []),
    ['?', 'Show this list'],
  ];
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts">
      <table className="table">
        <tbody>{rows.map(([k, v]) => <tr key={k}><td style={{ width: 120 }}><kbd className="lv-kbd">{k}</kbd></td><td>{v}</td></tr>)}</tbody>
      </table>
    </Modal>
  );
}


/**
 * In-room mode: the auctioneer calls the price out loud, moves it here with − / + or by typing,
 * then taps the team that won and confirms. Nobody bids from a phone.
 */
export function RoomHammer({ room, busy, run, onUndoResult, onPickLot }) {
  const { auction, currentLot, price, approvedTeams, roomEligibility, actions } = room;
  const rules = auction.rules || {};
  const inc = rules.increments;
  const base = currentLot.basePrice;
  const [picked, setPicked] = useState(null);
  const [typed, setTyped] = useState('');
  const [typeErr, setTypeErr] = useState('');
  useEffect(() => { setPicked(null); setTyped(''); setTypeErr(''); }, [currentLot.id]);
  const isBusy = (k) => busy === k;
  const paused = auction.status !== 'live';

  const setPrice = (n) => { setTypeErr(''); run('price', () => actions.setPrice(n)); };
  const submitTyped = (e) => {
    e.preventDefault();
    const n = parseLakhs(typed);
    if (!Number.isInteger(n) || n <= 0) { setTypeErr('Type an amount like 75, 75 L or 1.5 Cr.'); return; }
    if (n < base) { setTypeErr(`Base price is ${money(base)}.`); return; }
    setTyped('');
    setPrice(n);
  };
  const team = picked ? approvedTeams.find((t) => t.id === picked) : null;
  const teamEl = team ? roomEligibility.get(team.id) : null;
  const call = useCall(room.live);
  const startCall = () => team && teamEl?.ok && run('call', () => actions.call(team.id));
  const stopCall = () => run('cancelCall', actions.cancelCall);
  const pickTeam = (id) => {
    if (call) stopCall();
    setPicked(picked === id ? null : id);
  };

  // G = going once for the picked team, Esc = stop the call. Read through a ref so the listener binds once.
  const keys = useRef({});
  keys.current = { startCall, stopCall, call };
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea, select') || document.querySelector('.modal-backdrop')) return;
      if (e.key.toLowerCase() === 'g') keys.current.startCall();
      else if (e.key === 'Escape' && keys.current.call) keys.current.stopCall();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="lv-room">
      <div className="lv-room-price">
        <button type="button" className="lv-room-step" aria-label="Lower the price" disabled={paused || price <= base || isBusy('price')} onClick={() => setPrice(stepDown(price, base, inc))}><Minus /></button>
        <div className="lv-room-readout">
          <small>Bid at</small>
          <b className="num">{money(price)}</b>
          <span className="muted small">step {money(stepFor(price, inc))}</span>
        </div>
        <button type="button" className="lv-room-step is-up" aria-label="Raise the price" disabled={paused || isBusy('price')} onClick={() => setPrice(price + stepFor(price, inc))}><Plus /></button>
      </div>
      <form className="lv-room-type" onSubmit={submitTyped}>
        <input className="input" inputMode="decimal" placeholder="Type lakhs as a number (e.g. 75) or crores (e.g. 35.2 Cr)" value={typed} disabled={paused} onChange={(e) => { setTyped(e.target.value); setTypeErr(''); }} aria-label="Type a price" />
        <Button type="submit" size="sm" disabled={paused || !typed.trim()} loading={isBusy('price')}>Set</Button>
        <span className="lv-room-jumps" aria-label="Jump the price">
          {[50, 100, 200].map((j) => (
            <Button key={j} type="button" size="sm" variant="ghost" disabled={paused || isBusy('price')} onClick={() => setPrice(price + j)}>+{money(j).replace('₹', '')}</Button>
          ))}
        </span>
      </form>
      {typeErr && <p className="lv-room-err small">{typeErr}</p>}

      <div className="row-between"><span className="small muted">Tap the team to sell</span><span className="small muted">purse left · squad</span></div>
      <div className={`lv-room-teams ${picked ? 'has-pick' : ''}`}>
        {approvedTeams.map((t) => {
          const el = roomEligibility.get(t.id);
          const ok = el?.ok || el?.code === 'PAUSED';
          return (
            <button
              key={t.id}
              type="button"
              className={`lv-room-team ${picked === t.id ? 'is-picked' : ''}`}
              disabled={!ok}
              title={ok ? `Sell to ${t.name}` : el?.orgReason}
              onClick={() => pickTeam(t.id)}
              style={{ '--team': t.color || '#4a4441' }}
            >
              {picked === t.id && <span className="lv-room-pick-badge"><Check /> Selected</span>}
              <TeamMark team={t} size={30} />
              <span className="grow lv-room-team-name">
                <b className="truncate">{t.shortName || t.name}</b>
                <small>{!ok && el?.orgReason ? el.orgReason : `${money(remainingOf(t, rules))} · ${t.count || 0}/${rules.squadMax}`}</small>
              </span>
            </button>
          );
        })}
      </div>

      {team ? (
        <div className="lv-room-call" style={{ '--team': team.color || 'var(--accent)' }}>
          <div className="lv-room-call-head">
            <TeamMark team={team} size={34} />
            <span className="grow">
              <b>{team.shortName || team.name}</b> at <b className="num">{money(price)}</b>
              <small>{call ? `${call.label}… press again to go on, or raise the price to stop` : 'Call it, or sell straight away'}</small>
            </span>
            <span className="lv-callbar-steps" aria-hidden>{CALL_STAGES.map((st, i) => <i key={st} className={call && i <= call.stage ? 'is-done' : ''} />)}</span>
          </div>
          <div className="lv-room-confirm">
            <Button variant="primary" size="xl" className={`grow lv-sell ${call?.stage === 1 ? 'is-final' : ''}`} disabled={!teamEl?.ok || paused} loading={isBusy('call')} onClick={startCall}>
              <Gavel /> {!call ? 'Going once' : call.stage === 0 ? 'Going twice' : `Sell to ${team.shortName || team.name}`} <kbd className="lv-kbd">G</kbd>
            </Button>
            <Button variant="outline" size="xl" disabled={!teamEl?.ok} loading={isBusy('sellTo')} onClick={() => run('sellTo', () => actions.sellTo(team.id)).then(() => setPicked(null))}>
              Sell now
            </Button>
            <Button variant="ghost" size="xl" aria-label="Cancel" title="Cancel (Esc)" onClick={() => { if (call) stopCall(); setPicked(null); }}><X /></Button>
          </div>
        </div>
      ) : (
        <div className="lv-room-confirm">
          <Button variant="outline" size="lg" className="grow lv-unsold-btn" loading={isBusy('unsold')} onClick={() => run('unsold', actions.unsold)}>
            <XCircle /> Mark unsold <kbd className="lv-kbd">U</kbd>
          </Button>
          {onPickLot && <Button variant="outline" size="lg" onClick={onPickLot} title="Put up a different player"><ListOrdered /> Change player</Button>}
          <Button variant="outline" size="lg" loading={isBusy('skip')} onClick={() => run('skip', actions.skip)} title="Put this player at the back of the queue">
            <FastForward /> Skip
          </Button>
          {onUndoResult && <Button variant="ghost" size="lg" loading={isBusy('undoResult')} onClick={onUndoResult}><RotateCcw /> Undo last result</Button>}
        </div>
      )}
    </div>
  );
}

/** "Next player in 3…" while the result is on screen. */
function NextIn({ room }) {
  const at = room.live?.advanceAt ? new Date(room.live.advanceAt).getTime() : 0;
  const now = useServerNow(room.offset, !!at, 200);
  if (!at || room.auction.status !== 'live') return null;
  const secs = Math.max(0, Math.ceil((at - now) / 1000));
  return <p className="lv-desk-nextin">Next player goes up in <b className="num">{secs}</b> s · press Pause to hold</p>;
}

/** Big "SOLD to CSK for ₹1.5 Cr" line after the hammer, so the room hears and sees it. */
function LastResult({ room }) {
  const { lastResultLot: lot, lastResult: lr, teamById } = room;
  if (!lot || !lr) return null;
  const team = lr.outcome === 'sold' && lr.teamId ? teamById.get(lr.teamId) : null;
  return (
    <div className={`lv-desk-last ${team ? 'is-sold' : 'is-unsold'}`} style={{ '--team': team?.color || '#4a4441' }}>
      <span className="lv-desk-last-word">{team ? 'Sold' : 'Unsold'}</span>
      <span className="lv-desk-last-text">
        <b>{lot.name}</b>
        {team ? <>to <TeamMark team={team} size={34} /> <b>{team.name}</b> for <b className="num">{money(lr.amount)}</b></> : <>goes to the unsold list</>}
      </span>
    </div>
  );
}

/** In-room organiser: the controls fill the middle of the screen. */
export function RoomDesk({ room, busy, run, onPickLot, confirm }) {
  const { auction, currentLot, unsold, pending, actions } = room;
  const status = auction.status;
  const isBusy = (k) => busy === k;
  const [msgOpen, setMsgOpen] = useState(false);
  const [purseOpen, setPurseOpen] = useState(false);
  const endAuction = async () => {
    const ok = await confirm({
      title: 'End the auction?',
      body: `${pending.length} players are still waiting${unsold.length ? ` and ${unsold.length} are unsold` : ''}. Ending closes the auction for everyone and can’t be undone.`,
      confirmText: 'End auction', danger: true,
    });
    if (ok) run('end', actions.end);
  };
  const undoResult = async () => {
    const ok = await confirm({
      title: 'Undo the last result?',
      body: 'The most recent sold or unsold player goes back into the queue. If they were sold, the team gets the money back.',
      confirmText: 'Undo result',
    });
    if (ok) run('undoResult', actions.undoResult);
  };
  return (
    <section className="lv-panel lv-desk" aria-label="Auctioneer controls">
      <div className="lv-panel-head">
        <h3>Auctioneer controls</h3>
        <div className="row">
          {(status === 'live' || status === 'paused') && <>
            <Button variant="ghost" size="sm" className={room.live?.message ? 'is-on' : ''} onClick={() => setMsgOpen(true)}><Megaphone /> {room.live?.message ? 'Message up' : 'Screen message'}</Button>
            <Button variant="ghost" size="sm" onClick={() => setPurseOpen(true)}><Wallet /> Bonus / penalty</Button>
          </>}
          {(status === 'upcoming' || status === 'draft') && <Button variant="primary" size="sm" loading={isBusy('start')} onClick={() => run('start', actions.start)}><Play /> Start auction</Button>}
          {status === 'live' && <Button size="sm" loading={isBusy('pause')} onClick={() => run('pause', actions.pause)}><Pause /> Pause</Button>}
          {status === 'paused' && <Button variant="primary" size="sm" loading={isBusy('resume')} onClick={() => run('resume', actions.resume)}><Play /> Resume</Button>}
          {(status === 'live' || status === 'paused') && <Button variant="ghost" size="sm" onClick={endAuction} loading={isBusy('end')}><Square /> End</Button>}
        </div>
      </div>
      <div className="lv-desk-body">
        {(status === 'upcoming' || status === 'draft') && <p className="muted">Start the auction, then open the first player.</p>}
        {status === 'completed' && <p className="muted">The auction has ended.</p>}
        {(status === 'live' || status === 'paused') && (currentLot ? (
          <RoomHammer room={room} busy={busy} run={run} onUndoResult={undoResult} onPickLot={onPickLot} />
        ) : (
          <div className="lv-desk-open">
            <LastResult room={room} />
            <NextIn room={room} />
            <Button variant="primary" size="xl" block disabled={!pending.length || status !== 'live'} loading={isBusy('open')} onClick={() => run('open', () => actions.open())}>
              <Play /> Open next player <kbd className="lv-kbd">N</kbd>
            </Button>
            <div className="lv-desk-open-row">
              <Button size="lg" disabled={!pending.length || status !== 'live'} onClick={onPickLot}><ListOrdered /> Choose a player</Button>
              <Button size="lg" disabled={!unsold.length} loading={isBusy('requeue')} onClick={() => run('requeue', actions.requeueUnsold)}><Redo2 /> Bring back unsold ({unsold.length})</Button>
              <Button size="lg" variant="ghost" loading={isBusy('undoResult')} onClick={undoResult}><RotateCcw /> Undo last result</Button>
            </div>
            {status === 'paused' && <p className="muted small">Resume the auction to open the next player.</p>}
            {!pending.length && <p className="muted small">{unsold.length ? 'Every player has been called once. Bring back the unsold ones or end the auction.' : 'Every player has been through the auction.'}</p>}
          </div>
        ))}
      </div>
      <MessageModal open={msgOpen} onClose={() => setMsgOpen(false)} room={room} run={run} />
      <PurseModal open={purseOpen} onClose={() => setPurseOpen(false)} room={room} run={run} />
    </section>
  );
}

/** Organiser controls: auction flow, hammer, undo, and bidding on behalf of teams. */
export default function OrganiserConsole({ room, busy, run, onPickLot, confirm }) {
  const { auction, live, currentLot, approvedTeams, eligibility, unsold, pending, actions } = room;
  const status = auction.status;
  const hasBid = !!live?.bid;
  const lotLive = !!currentLot;
  const isBusy = (k) => busy === k;
  const [msgOpen, setMsgOpen] = useState(false);
  const [purseOpen, setPurseOpen] = useState(false);

  const endAuction = async () => {
    const ok = await confirm({
      title: 'End the auction?',
      body: `${pending.length} players are still waiting${unsold.length ? ` and ${unsold.length} are unsold` : ''}. Ending closes bidding for everyone and can’t be undone.`,
      confirmText: 'End auction', danger: true,
    });
    if (ok) run('end', actions.end);
  };
  const undoResult = async () => {
    const ok = await confirm({
      title: 'Undo the last result?',
      body: 'The most recent sold or unsold player goes back into the queue. If they were sold, the team gets the money back.',
      confirmText: 'Undo result',
    });
    if (ok) run('undoResult', actions.undoResult);
  };

  return (
    <section className="lv-panel lv-console" aria-label="Organiser controls">
      <div className="lv-panel-head">
        <h3>{room.isRoom ? 'In-room auction' : 'Run the auction'}</h3>
        <div className="row">
          {(status === 'live' || status === 'paused') && <>
            <Button variant="ghost" size="sm" className={`icon-btn ${room.live?.message ? 'is-on' : ''}`} title="Message on every screen" onClick={() => setMsgOpen(true)}><Megaphone /></Button>
            <Button variant="ghost" size="sm" className="icon-btn" title="Bonus or penalty" onClick={() => setPurseOpen(true)}><Wallet /></Button>
          </>}
          {(status === 'upcoming' || status === 'draft') && (
            <Button variant="primary" size="sm" loading={isBusy('start')} onClick={() => run('start', actions.start)}><Play /> Start auction</Button>
          )}
          {status === 'live' && <Button size="sm" loading={isBusy('pause')} onClick={() => run('pause', actions.pause)}><Pause /> Pause</Button>}
          {status === 'paused' && <Button variant="primary" size="sm" loading={isBusy('resume')} onClick={() => run('resume', actions.resume)}><Play /> Resume</Button>}
          {(status === 'live' || status === 'paused') && <Button variant="ghost" size="sm" onClick={endAuction} loading={isBusy('end')}><Square /> End</Button>}
        </div>
      </div>

      {(status === 'live' || status === 'paused') && (
        <>
          {!lotLive ? (
            <div className="lv-console-open">
              <Button variant="primary" size="lg" block disabled={!pending.length || status !== 'live'} loading={isBusy('open')} onClick={() => run('open', () => actions.open())}>
                <Play /> Open next player <kbd className="lv-kbd">N</kbd>
              </Button>
              <div className="row">
                <Button size="sm" className="grow" disabled={!pending.length || status !== 'live'} onClick={onPickLot}><ListOrdered /> Choose a player</Button>
                <Button size="sm" className="grow" disabled={!unsold.length} loading={isBusy('requeue')} onClick={() => run('requeue', actions.requeueUnsold)}><Redo2 /> Re-run unsold ({unsold.length})</Button>
              </div>
              {status === 'paused' && <p className="muted small">Resume the auction to open the next player.</p>}
            </div>
          ) : room.isRoom ? (
            <RoomHammer room={room} busy={busy} run={run} />
          ) : (
            <div className="lv-hammer">
              <Button variant="primary" size="xl" className="lv-sell" disabled={!hasBid} loading={isBusy('sell')} onClick={() => run('sell', actions.sell)}>
                <Gavel /> Sell <kbd className="lv-kbd">S</kbd>
              </Button>
              <Button variant="outline" size="xl" className="lv-unsold-btn" loading={isBusy('unsold')} onClick={() => run('unsold', actions.unsold)}>
                <XCircle /> Unsold <kbd className="lv-kbd">U</kbd>
              </Button>
            </div>
          )}
          <div className="row wrap">
            {!room.isRoom && <Button size="sm" variant="ghost" disabled={!hasBid} loading={isBusy('undoBid')} onClick={() => run('undoBid', actions.undoBid)}><Undo2 /> Undo last bid</Button>}
            {lotLive && <Button size="sm" variant="ghost" loading={isBusy('skip')} onClick={() => run('skip', actions.skip)}><FastForward /> Skip to the back</Button>}
            <Button size="sm" variant="ghost" loading={isBusy('undoResult')} onClick={undoResult}><RotateCcw /> Undo last result</Button>
          </div>

          {lotLive && !room.isRoom && (
            <div className="lv-bidfor">
              <div className="row-between"><span className="small muted">Bid for a team</span><span className="small muted">next {money(live?.nextBid)}</span></div>
              <div className="lv-bidfor-grid">
                {approvedTeams.map((t, i) => {
                  const el = eligibility.get(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`lv-bidfor-btn ${live?.bid?.teamId === t.id ? 'is-leading' : ''}`}
                      disabled={!el?.ok || isBusy('bidFor:' + t.id)}
                      title={el?.ok ? `Bid ${money(el.amount)} for ${t.name}` : el?.orgReason}
                      onClick={() => run('bidFor:' + t.id, () => actions.bidFor(t.id, el.amount))}
                      style={{ '--team': t.color || '#4a4441' }}
                    >
                      {i < 9 && <kbd className="lv-kbd">{i + 1}</kbd>}
                      <TeamMark team={t} size={26} />
                      <span className="truncate grow">{t.name}</span>
                      {live?.bid?.teamId === t.id && <span className="lv-lead-dot" aria-label="Highest bidder" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
      {status === 'completed' && <p className="muted small">The auction has ended.</p>}
      <MessageModal open={msgOpen} onClose={() => setMsgOpen(false)} room={room} run={run} />
      <PurseModal open={purseOpen} onClose={() => setPurseOpen(false)} room={room} run={run} />
    </section>
  );
}
