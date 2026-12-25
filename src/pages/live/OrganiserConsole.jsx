import { useMemo, useState } from 'react';
import { Gavel, ListOrdered, Pause, Play, Redo2, RotateCcw, Search, Square, Undo2, XCircle } from 'lucide-react';
import { Button, EmptyState, Modal, PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import { money } from '../../lib/format.js';

export function LotPicker({ open, onClose, room, onPick }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = room.pending.filter((l) => !term || l.name.toLowerCase().includes(term) || (l.country || '').toLowerCase().includes(term) || (l.role || '').toLowerCase().includes(term));
    const map = new Map();
    list.forEach((l) => { const k = l.set || 'Main'; if (!map.has(k)) map.set(k, []); map.get(k).push(l); });
    return [...map.entries()];
  }, [room.pending, q]);
  return (
    <Modal open={open} onClose={onClose} title="Choose the next player" wide>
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

export function ShortcutsHelp({ open, onClose, isOrganiser, isTeam }) {
  const rows = [
    ...(isTeam ? [['Space or B', 'Bid the next amount']] : []),
    ...(isOrganiser ? [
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

/** Organiser controls: auction flow, hammer, undo, and bidding on behalf of teams. */
export default function OrganiserConsole({ room, busy, run, onPickLot, confirm }) {
  const { auction, live, currentLot, approvedTeams, eligibility, unsold, pending, actions } = room;
  const status = auction.status;
  const hasBid = !!live?.bid;
  const lotLive = !!currentLot;
  const isBusy = (k) => busy === k;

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
        <h3>Run the auction</h3>
        <div className="row">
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
            <Button size="sm" variant="ghost" disabled={!hasBid} loading={isBusy('undoBid')} onClick={() => run('undoBid', actions.undoBid)}><Undo2 /> Undo last bid</Button>
            <Button size="sm" variant="ghost" loading={isBusy('undoResult')} onClick={undoResult}><RotateCcw /> Undo last result</Button>
          </div>

          {lotLive && (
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
    </section>
  );
}
