import { useEffect, useState } from 'react';
import { Megaphone, Wallet } from 'lucide-react';
import { Button, Modal, PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import { money } from '../../lib/format.js';
import { parseLakhs } from '../../lib/excel.js';
import { remainingOf } from '../../lib/live.js';

const PRESETS = ['Tea break, back in 10 minutes', 'Short break, back in 5 minutes', 'Next set starting soon', 'Lunch break'];

/** One line on every screen in the room: "Tea break, back in 10 minutes". */
export function MessageModal({ open, onClose, room, run }) {
  const current = room.live?.message || '';
  const [text, setText] = useState(current);
  useEffect(() => { if (open) setText(current); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = (t) => run('message', () => room.actions.message(t)).then(onClose);
  return (
    <Modal open={open} onClose={onClose} title="Message on every screen"
      footer={<>
        {current && <Button variant="ghost" onClick={() => send('')}>Take it down</Button>}
        <Button variant="primary" disabled={!text.trim()} onClick={() => send(text)}><Megaphone /> Show it</Button>
      </>}>
      <input className="input" autoFocus maxLength={90} placeholder="Tea break, back in 10 minutes" value={text}
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) send(text); }} />
      <div className="lv-presets">
        {PRESETS.map((p) => <button key={p} type="button" className="lv-preset" onClick={() => setText(p)}>{p}</button>)}
      </div>
      <p className="muted small">It shows across the top of the projector, the teams’ phones and the watch link until you take it down.</p>
    </Modal>
  );
}

/** Bonus or penalty on a team's purse, with a reason everyone can see in the history. */
export function PurseModal({ open, onClose, room, run, initialTeamId }) {
  const { approvedTeams, auction } = room;
  const rules = auction.rules || {};
  const [teamId, setTeamId] = useState(null);
  const [sign, setSign] = useState(1);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setTeamId(initialTeamId || null); setSign(1); setAmount(''); setNote(''); setErr('');
  }, [open, initialTeamId]);
  const team = approvedTeams.find((t) => t.id === teamId);
  const save = () => {
    const n = parseLakhs(amount);
    if (!team) { setErr('Pick a team.'); return; }
    if (!Number.isInteger(n) || n <= 0) { setErr('Type an amount like 50, 50 L or 1 Cr.'); return; }
    run('purse', () => room.actions.adjustPurse(team.id, sign * n, note)).then(onClose);
  };
  return (
    <Modal open={open} onClose={onClose} title="Bonus or penalty" wide
      footer={<Button variant="primary" onClick={save}><Wallet /> {sign > 0 ? 'Add to purse' : 'Take from purse'}</Button>}>
      <div className="lv-pick-teams">
        {approvedTeams.map((t) => (
          <button key={t.id} type="button" className={`lv-pick-team ${teamId === t.id ? 'is-picked' : ''}`} style={{ '--team': t.color || '#4a4441' }} onClick={() => { setTeamId(t.id); setErr(''); }}>
            <TeamMark team={t} size={30} />
            <span><b>{t.shortName || t.name}</b><small>{money(remainingOf(t, rules))} left</small></span>
          </button>
        ))}
      </div>
      <div className="lv-purse-row">
        <div className="seg" role="radiogroup" aria-label="Bonus or penalty">
          <button type="button" role="radio" aria-checked={sign > 0} className={sign > 0 ? 'is-on' : ''} onClick={() => setSign(1)}>+ Bonus</button>
          <button type="button" role="radio" aria-checked={sign < 0} className={sign < 0 ? 'is-on is-neg' : ''} onClick={() => setSign(-1)}>− Penalty</button>
        </div>
        <input className="input" inputMode="decimal" placeholder="Amount, e.g. 50 L or 1 Cr" value={amount} onChange={(e) => { setAmount(e.target.value); setErr(''); }} />
      </div>
      <input className="input" maxLength={80} placeholder="Reason (optional), e.g. Late to the room" value={note} onChange={(e) => setNote(e.target.value)} />
      {err && <p className="lv-room-err small">{err}</p>}
      {team && (
        <div className="lv-purse-sum">
          <span>{team.name}: {money(remainingOf(team, rules))} left now
            {Number.isInteger(parseLakhs(amount)) && parseLakhs(amount) > 0 && <> → <b>{money(remainingOf(team, rules) + sign * parseLakhs(amount))}</b></>}
          </span>
          {team.adjustments?.length > 0 && (
            <ul className="lv-adj-list">
              {[...team.adjustments].reverse().map((x, i) => (
                <li key={i}><b className={x.amount < 0 ? 'neg' : 'pos'}>{x.amount > 0 ? '+' : '−'}{money(Math.abs(x.amount))}</b> {x.note || (x.amount > 0 ? 'Bonus' : 'Penalty')}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}

/** Fix a sale after the hammer: another team, another price. */
export function EditSaleModal({ lot, onClose, room, run }) {
  const { approvedTeams } = room;
  const [teamId, setTeamId] = useState(null);
  const [price, setPrice] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!lot) return;
    setTeamId(lot.soldTo); setPrice(String(lot.soldPrice >= 100 ? `${lot.soldPrice / 100} Cr` : `${lot.soldPrice} L`)); setErr('');
  }, [lot]);
  if (!lot) return null;
  const save = () => {
    const n = parseLakhs(price);
    if (!Number.isInteger(n) || n <= 0) { setErr('Type a price like 75 L or 2.4 Cr.'); return; }
    setErr('');
    run('editSale', async () => {
      try { await room.actions.editSale(lot.id, teamId, n); onClose(); } catch (e) { setErr(e?.message || 'That didn’t work.'); }
    });
  };
  return (
    <Modal open={!!lot} onClose={onClose} title="Fix this sale" wide
      footer={<Button variant="primary" onClick={save}>Save the change</Button>}>
      <div className="lv-fix-head">
        <PlayerPhoto src={lot.imageUrl} name={lot.name} size={48} />
        <div><b>{lot.name}</b><div className="muted small">{lot.role} · sold for {money(lot.soldPrice)} to {room.teamById.get(lot.soldTo)?.name || 'a team'}</div></div>
      </div>
      <p className="small muted">Team</p>
      <div className="lv-pick-teams">
        {approvedTeams.map((t) => (
          <button key={t.id} type="button" className={`lv-pick-team ${teamId === t.id ? 'is-picked' : ''}`} style={{ '--team': t.color || '#4a4441' }} onClick={() => setTeamId(t.id)}>
            <TeamMark team={t} size={30} />
            <span><b>{t.shortName || t.name}</b><small>{t.count || 0} {t.count === 1 ? 'player' : 'players'}</small></span>
          </button>
        ))}
      </div>
      <p className="small muted">Price</p>
      <input className="input" inputMode="decimal" value={price} onChange={(e) => { setPrice(e.target.value); setErr(''); }} onKeyDown={(e) => e.key === 'Enter' && save()} />
      {err && <p className="lv-room-err small">{err}</p>}
      <p className="muted small">Both teams’ purses and squads update straight away.</p>
    </Modal>
  );
}

/** Big line across the top of every screen while the organiser has a message up. */
export function ScreenMessage({ text }) {
  if (!text) return null;
  return <div className="lv-message" role="status" aria-live="polite"><Megaphone /> <span>{text}</span></div>;
}
