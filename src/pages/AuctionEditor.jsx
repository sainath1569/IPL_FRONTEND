import { usePaymentsEnabled } from '../lib/appConfig.js';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowDown, ArrowLeft, ArrowUp, Check, Download, ListPlus, Lock, MonitorPlay, Plus, Smartphone, Trash2, Upload, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { crToLakhs, lakhsToCr, money } from '../lib/format.js';
import { downloadLots } from '../lib/sheets.js';
import PlayerFilters, { Pager, useCountries, usePlayerQuery } from '../components/PlayerFilters.jsx';
import ImageUpload from '../components/ImageUpload.jsx';
import LotSheetImport from '../components/LotSheetImport.jsx';
import TeamsStep, { initialPick, saveTeamPick } from '../components/TeamsStep.jsx';
import { Alert, Button, EmptyState, Field, PlayerPhoto, Spinner, StatusBadge, Switch, notify } from '../components/ui.jsx';

const STEPS = [
  { label: 'Details', sub: 'Name, date and place' },
  { label: 'Rules', sub: 'Purse, squads and bids' },
  { label: 'Players', sub: 'Who goes under the hammer' },
  { label: 'Teams', sub: 'Who is bidding' },
  { label: 'Payment & publish', sub: 'Entry fee and go live' },
];
export const LAST = STEPS.length - 1;
export const SET_PRESETS = ['Marquee', 'Batters', 'Bowlers', 'All-rounders', 'Wicketkeepers', 'Uncapped'];
const DEFAULT_RULES = {
  mode: 'online', purse: 1000, squadMin: 11, squadMax: 18, overseasMax: 4, bidTimerSec: 20, autoSell: true, autoRequeue: false, enforceReserve: true,
  increments: [{ upto: 100, step: 5 }, { upto: 200, step: 10 }, { upto: 500, step: 20 }, { upto: null, step: 25 }],
};

const pad = (n) => String(n).padStart(2, '0');
function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const locked = (status) => status === 'live' || status === 'paused' || status === 'completed';
export const lotToEntry = (l) => ({ playerId: l.playerId, name: l.name, role: l.role, country: l.country, overseas: l.overseas, capped: l.capped, age: l.age ?? null, imageUrl: l.imageUrl, basePrice: l.basePrice, set: l.set || 'Main' });

/* ------------------------------------------------------------------ */
function DetailsStep({ value, onChange, errors }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="card card-pad">
      <div className="form-grid">
        <Field label="Auction name" error={errors.name} className="span-2">{(id) => <input id={id} className="input" placeholder="Office Premier League 2027" value={value.name} onChange={set('name')} autoFocus />}</Field>
        <Field label="Description" hint="Optional. Tell teams what this auction is for." className="span-2">{(id) => <textarea id={id} className="textarea" value={value.description} onChange={set('description')} />}</Field>
        <Field label="Date and start time" error={errors.scheduledAt}>{(id) => <input id={id} type="datetime-local" className="input" value={value.scheduledAt} onChange={set('scheduledAt')} />}</Field>
        <Field label="Maximum teams" hint="Between 2 and 16." error={errors.maxTeams}>{(id) => <input id={id} type="number" min="2" max="16" inputMode="numeric" className="input" value={value.maxTeams} onChange={set('maxTeams')} />}</Field>
        <Field label="Venue" hint="Optional. Where people meet, or Online.">{(id) => <input id={id} className="input" placeholder="Clubhouse, Hyderabad" value={value.venue} onChange={set('venue')} />}</Field>
        <Field label="Contact phone" hint="Optional. Shown to teams who want to join.">{(id) => <input id={id} type="tel" className="input" value={value.contactPhone} onChange={set('contactPhone')} />}</Field>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function RulesStep({ rules, onChange, errors, readOnly }) {
  const set = (k, v) => onChange({ ...rules, [k]: v });
  const setInc = (i, k, v) => set('increments', rules.increments.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const addInc = () => {
    const inc = [...rules.increments];
    const lastBounded = inc.filter((r) => r.upto != null).at(-1);
    inc.splice(inc.length - 1, 0, { upto: (Number(lastBounded?.upto) || 0) + 100, step: Number(inc.at(-1)?.step) || 10 });
    set('increments', inc);
  };
  const removeInc = (i) => set('increments', rules.increments.filter((_, j) => j !== i));

  return (
    <div className="stack-lg">
      {readOnly && <Alert kind="warn">This auction has started, so the rules can no longer change.</Alert>}
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0 }} className="stack-lg">
        <div className="card">
          <div className="card-head"><h2>How will you run it?</h2></div>
          <div className="card-pad mode-pick" role="radiogroup" aria-label="Auction mode">
            {[
              ['online', Smartphone, 'Online', 'Teams bid from their own phones. A bid timer runs each player and sells to the highest bidder.'],
              ['room', MonitorPlay, 'In-room', 'Everyone is in one room. You call the price, tap the team and sell; the projector shows it. No phones, no timer.'],
            ].map(([m, Icon, title, text]) => (
              <button key={m} type="button" role="radio" aria-checked={rules.mode === m} className={`mode-card ${rules.mode === m ? 'is-on' : ''}`} onClick={() => set('mode', m)}>
                <Icon /><span><strong>{title}</strong><small>{text}</small></span>
                {rules.mode === m && <Check className="mode-check" />}
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h2>Purse and squads</h2></div>
          <div className="card-pad form-grid">
            <Field label="Purse per team (crore)" error={errors.purse} hint={Number(rules.purseCr) > 0 ? `Every team starts with ${money(crToLakhs(rules.purseCr))}.` : 'For example 10 for ₹10 Cr.'}>
              {(id) => <div className="input-suffix"><input id={id} type="number" min="0.1" step="0.05" inputMode="decimal" className="input" value={rules.purseCr} onChange={(e) => set('purseCr', e.target.value)} /><span className="suffix">Cr</span></div>}
            </Field>
            <Field label="Overseas players per squad" hint="The most overseas players one team can buy." error={errors.overseasMax}>{(id) => <input id={id} type="number" min="0" inputMode="numeric" className="input" value={rules.overseasMax} onChange={(e) => set('overseasMax', e.target.value)} />}</Field>
            <Field label="Minimum squad size" hint="A team can’t finish (We’re done) with fewer players than this." error={errors.squadMin}>{(id) => <input id={id} type="number" min="1" inputMode="numeric" className="input" value={rules.squadMin} onChange={(e) => set('squadMin', e.target.value)} />}</Field>
            <Field label="Maximum squad size" hint="A team that reaches this many can’t buy more. The other teams carry on." error={errors.squadMax}>{(id) => <input id={id} type="number" min="1" inputMode="numeric" className="input" value={rules.squadMax} onChange={(e) => set('squadMax', e.target.value)} />}</Field>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h2>Bid steps</h2></div>
          <div className="card-pad stack">
            <p className="help">Each bid raises the price by a fixed step, and the step can grow as the price climbs. With the default, bids go up ₹5 L at a time until ₹1 Cr, then ₹10 L until ₹2 Cr, and so on.</p>
            {errors.increments && <Alert>{errors.increments}</Alert>}
            <div className="table-wrap">
              <table className="table inc-table">
                <thead><tr><th>While the price is below</th><th>Raise each bid by</th><th aria-label="Remove" /></tr></thead>
                <tbody>
                  {rules.increments.map((r, i) => {
                    const last = i === rules.increments.length - 1;
                    return (
                      <tr key={i}>
                        <td>
                          {last ? <span className="muted">Any price above that</span> : (
                            <div className="input-suffix" style={{ maxWidth: 200 }}>
                              <input className="input" type="number" min="1" inputMode="numeric" aria-label="Price limit in lakhs" value={r.upto ?? ''} onChange={(e) => setInc(i, 'upto', e.target.value)} />
                              <span className="suffix">L</span>
                            </div>
                          )}
                          {!last && Number(r.upto) > 0 && <div className="tiny muted" style={{ marginTop: 4 }}>{money(Number(r.upto))}</div>}
                        </td>
                        <td>
                          <div className="input-suffix" style={{ maxWidth: 160 }}>
                            <input className="input" type="number" min="1" inputMode="numeric" aria-label="Step in lakhs" value={r.step} onChange={(e) => setInc(i, 'step', e.target.value)} />
                            <span className="suffix">L</span>
                          </div>
                        </td>
                        <td style={{ width: 48 }}>{!last && rules.increments.length > 1 && <button type="button" className="btn btn-ghost icon-btn" onClick={() => removeInc(i)} aria-label="Remove this price band"><Trash2 size={16} /></button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div><Button size="sm" onClick={addInc}><Plus />Add a price band</Button></div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h2>{rules.mode === 'room' ? 'Safeguards' : 'Timer and safeguards'}</h2></div>
          <div className="card-pad">
            {rules.mode === 'room' ? (
              <p className="help" style={{ marginTop: 0 }}>In-room auctions have no timer: you call “Going once, going twice” and sell when the room goes quiet.</p>
            ) : <>
            <div className="rule-switch">
              <div>
                <strong>Bid timer</strong>
                <p className="help">Seconds teams get to answer each bid. Every new bid restarts the clock. Use 0 to turn the timer off and call it yourself.</p>
              </div>
              <div className="row wrap" style={{ gap: 6, flex: 'none', justifyContent: 'flex-end' }}>
                {[10, 15, 30, 60].map((n) => (
                  <Button key={n} type="button" size="sm" variant={Number(rules.bidTimerSec) === n ? 'primary' : 'outline'} onClick={() => set('bidTimerSec', n)}>{n === 60 ? '1 min' : `${n}s`}</Button>
                ))}
                <div className="input-suffix" style={{ width: 110 }}>
                  <input className="input" type="number" min="0" max="300" inputMode="numeric" aria-label="Bid timer in seconds" value={rules.bidTimerSec} onChange={(e) => set('bidTimerSec', e.target.value)} />
                  <span className="suffix">sec</span>
                </div>
              </div>
            </div>
            {errors.bidTimerSec && <div className="field-error" style={{ marginTop: -6, marginBottom: 8 }}>{errors.bidTimerSec}</div>}
            <div className="rule-switch">
              <div>
                <strong>Sell automatically when the timer ends</strong>
                <p className="help">On: the player goes to the highest bidder, or is marked unsold if nobody bid. Off: the timer only signals, and you bring the hammer down.</p>
              </div>
              <Switch checked={rules.autoSell} onChange={(v) => set('autoSell', v)} disabled={readOnly || Number(rules.bidTimerSec) === 0} />
            </div>
            <div className="rule-switch">
              <div>
                <strong>Bring unsold players back automatically</strong>
                <p className="help">On: when the list runs out, unsold players come up again by themselves. Off: you bring them back with a button.</p>
              </div>
              <Switch checked={!!rules.autoRequeue} onChange={(v) => set('autoRequeue', v)} disabled={readOnly} />
            </div>
            </>}
            <div className="rule-switch">
              <div>
                <strong>Keep money for a full squad</strong>
                <p className="help">Stops a team from spending so much that it cannot afford the minimum squad at base prices.</p>
              </div>
              <Switch checked={rules.enforceReserve} onChange={(v) => set('enforceReserve', v)} disabled={readOnly} />
            </div>
          </div>
        </div>
      </fieldset>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function PlayersStep({ auction, selected, setSelected, readOnly }) {
  const list = usePlayerQuery({ scope: 'all', limit: 50 });
  const countries = useCountries();
  const [checked, setChecked] = useState(new Set());
  const [bulkSet, setBulkSet] = useState('Marquee');
  const [customSet, setCustomSet] = useState('');
  const [addingAll, setAddingAll] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const chosen = useMemo(() => new Set(selected.map((s) => s.playerId)), [selected]);
  const items = list.data?.items || [];

  const groups = useMemo(() => {
    const order = [];
    const map = new Map();
    selected.forEach((s, i) => {
      if (!map.has(s.set)) { map.set(s.set, []); order.push(s.set); }
      map.get(s.set).push({ ...s, index: i });
    });
    return order.map((name) => ({ name, rows: map.get(name) }));
  }, [selected]);
  const setNames = [...new Set([...SET_PRESETS, 'Main', ...groups.map((g) => g.name)])];

  const toEntry = (p, set = 'Main') => ({ playerId: p.id, name: p.name, role: p.role, country: p.country, overseas: p.overseas, capped: p.capped, imageUrl: p.imageUrl, basePrice: p.basePrice, set });
  const toggle = (p) => setSelected((cur) => (cur.some((s) => s.playerId === p.id) ? cur.filter((s) => s.playerId !== p.id) : [...cur, toEntry(p)]));

  const addAllMatching = async () => {
    setAddingAll(true);
    try {
      const all = [];
      const base = new URLSearchParams(list.query);
      base.set('limit', '100');
      for (let page = 1; page <= 20; page++) {
        base.set('page', String(page));
        const res = await api.get(`/players?${base}`);
        all.push(...res.items);
        if (!res.items.length || all.length >= res.total) break;
      }
      setSelected((cur) => {
        const have = new Set(cur.map((s) => s.playerId));
        return [...cur, ...all.filter((p) => !have.has(p.id)).map((p) => toEntry(p))];
      });
    } catch (e) {
      notify.error(e);
    } finally {
      setAddingAll(false);
    }
  };

  const update = (index, patch) => setSelected((cur) => cur.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const move = (index, dir) => setSelected((cur) => {
    const set = cur[index].set;
    let j = index + dir;
    while (j >= 0 && j < cur.length && cur[j].set !== set) j += dir;
    if (j < 0 || j >= cur.length) return cur;
    const next = [...cur];
    [next[index], next[j]] = [next[j], next[index]];
    return next;
  });
  const toggleCheck = (id) => setChecked((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const applyBulkSet = () => {
    const name = (bulkSet === '__custom' ? customSet : bulkSet).trim();
    if (!name) return;
    setSelected((cur) => {
      // Checked players move to the end of the chosen set, keeping their relative order.
      const moving = cur.filter((s) => checked.has(s.playerId)).map((s) => ({ ...s, set: name }));
      const rest = cur.filter((s) => !checked.has(s.playerId));
      const lastIdx = rest.map((s) => s.set).lastIndexOf(name);
      return lastIdx === -1 ? [...rest, ...moving] : [...rest.slice(0, lastIdx + 1), ...moving, ...rest.slice(lastIdx + 1)];
    });
    setChecked(new Set());
  };
  const removeChecked = () => { setSelected((cur) => cur.filter((s) => !checked.has(s.playerId))); setChecked(new Set()); };

  const overseas = selected.filter((s) => s.overseas).length;
  const summary = (
    <div className="summary-list">
      <div><span className="num">{selected.length}</span><span className="tiny muted">Players chosen</span></div>
      <div><span className="num">{groups.length}</span><span className="tiny muted">Sets</span></div>
      <div><span className="num">{overseas}</span><span className="tiny muted">Overseas</span></div>
      <div><span className="num">{money(selected.reduce((a, s) => a + (Number(s.basePrice) || 0), 0))}</span><span className="tiny muted">Total base value</span></div>
    </div>
  );
  const sheetBar = (
    <div className="row-between wrap">
      <p className="help" style={{ maxWidth: 560 }}>Prefer a spreadsheet? Download the list, edit sets, order and base prices in Excel, and upload it back. New names are added to My players.</p>
      <div className="row">
        <Button onClick={() => downloadLots(auction?.name, selected).catch(notify.error)} disabled={!selected.length}><Download />Download sheet</Button>
        {!readOnly && <Button onClick={() => setSheetOpen(true)}><Upload />Upload sheet</Button>}
      </div>
    </div>
  );

  if (readOnly) {
    return (
      <div className="stack-lg">
        <Alert kind="warn">The auction has started, so the player list is fixed.</Alert>
        {summary}
        {sheetBar}
        <div className="card">
          {groups.map((g) => (
            <div key={g.name}>
              <div className="sel-group-head"><span>{g.name}</span><span className="muted">{g.rows.length}</span></div>
              {g.rows.map((s) => (
                <div key={s.playerId} className="pick-row" style={{ cursor: 'default' }}>
                  <PlayerPhoto src={s.imageUrl} name={s.name} size={34} />
                  <div className="grow truncate"><div className="truncate">{s.name}</div><div className="meta">{s.role}, {s.country}</div></div>
                  <span className="num">{money(s.basePrice)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      {summary}
      {sheetBar}
      <div className="picker">
        <div className="card">
          <div className="card-head"><h2>Player library</h2><Link to="/players" className="link small" target="_blank">Manage players</Link></div>
          <div className="card-pad stack" style={{ paddingBottom: 12 }}>
            <PlayerFilters filters={list.filters} update={list.update} countries={countries} />
            {list.data?.total > 0 && (
              <div className="row-between small">
                <span className="muted">{list.data.total} matching</span>
                <Button size="sm" onClick={addAllMatching} loading={addingAll}><ListPlus />Add all {list.data.total > 2000 ? 'first 2000' : list.data.total}</Button>
              </div>
            )}
          </div>
          <div className="pick-list" style={{ borderTop: '1px solid var(--line)' }}>
            {list.error ? <div className="card-pad"><Alert>{list.error.message}</Alert></div>
              : list.loading && !list.data ? <div className="loading-block"><Spinner /></div>
              : items.length === 0 ? <EmptyState title="No players found">Try another search, or add your own players on the Players page.</EmptyState>
              : items.map((p) => (
                <label key={p.id} className="pick-row">
                  <input type="checkbox" checked={chosen.has(p.id)} onChange={() => toggle(p)} />
                  <PlayerPhoto src={p.imageUrl} name={p.name} size={34} />
                  <div className="grow truncate">
                    <div className="truncate" style={{ fontWeight: 600 }}>{p.name}</div>
                    <div className="meta">{p.role}, {p.country}{p.overseas ? ' (overseas)' : ''}</div>
                  </div>
                  <span className="num" style={{ fontSize: 16 }}>{money(p.basePrice)}</span>
                </label>
              ))}
          </div>
          <Pager page={list.page} limit={list.limit} total={list.data?.total} setPage={list.setPage} />
        </div>

        <div className="card">
          <div className="card-head"><h2>In this auction</h2><span className="muted small">{selected.length} players</span></div>
          {checked.size > 0 && (
            <div className="bulkbar">
              <strong>{checked.size} selected</strong>
              <span>Move to set</span>
              <select className="select" value={bulkSet} onChange={(e) => setBulkSet(e.target.value)} aria-label="Set">
                {setNames.map((s) => <option key={s} value={s}>{s}</option>)}
                <option value="__custom">New set…</option>
              </select>
              {bulkSet === '__custom' && <input className="input" style={{ height: 32, width: 140 }} placeholder="Set name" value={customSet} onChange={(e) => setCustomSet(e.target.value)} />}
              <Button size="sm" variant="primary" onClick={applyBulkSet}>Move</Button>
              <Button size="sm" variant="ghost" onClick={removeChecked}><Trash2 />Remove</Button>
              <Button size="sm" variant="ghost" onClick={() => setChecked(new Set())}>Clear</Button>
            </div>
          )}
          <div className="pick-list" style={{ maxHeight: 640 }}>
            {selected.length === 0 ? (
              <EmptyState icon={ListPlus} title="No players yet">Tick players in the library to add them, or upload a sheet. Players are auctioned set by set, top to bottom.</EmptyState>
            ) : groups.map((g) => (
              <div key={g.name}>
                <div className="sel-group-head">
                  <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
                      checked={g.rows.every((r) => checked.has(r.playerId))}
                      onChange={(e) => setChecked((c) => { const n = new Set(c); g.rows.forEach((r) => (e.target.checked ? n.add(r.playerId) : n.delete(r.playerId))); return n; })}
                      aria-label={`Select all in ${g.name}`} />
                    {g.name}
                  </label>
                  <span className="muted">{g.rows.length}</span>
                </div>
                {g.rows.map((s, k) => (
                  <div key={s.playerId} className="sel-row">
                    <input type="checkbox" checked={checked.has(s.playerId)} onChange={() => toggleCheck(s.playerId)} aria-label={`Select ${s.name}`} />
                    <div className="row truncate" style={{ gap: 10 }}>
                      <PlayerPhoto src={s.imageUrl} name={s.name} size={30} />
                      <div className="truncate"><div className="truncate small" style={{ fontWeight: 600 }}>{s.name}</div><div className="tiny muted">{s.role}{s.overseas ? ', overseas' : ''}</div></div>
                    </div>
                    <div className="input-suffix sel-price">
                      <input className="input" type="number" min="1" inputMode="numeric" value={s.basePrice} onChange={(e) => update(s.index, { basePrice: e.target.value })} aria-label={`Base price for ${s.name} in lakhs`} title={money(Number(s.basePrice))} />
                      <span className="suffix" style={{ right: 8 }}>L</span>
                    </div>
                    <select className="select sel-set" value={s.set} onChange={(e) => update(s.index, { set: e.target.value })} aria-label={`Set for ${s.name}`}>
                      {setNames.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <div className="order">
                      <button type="button" className="btn btn-ghost" disabled={k === 0} onClick={() => move(s.index, -1)} aria-label="Move up"><ArrowUp size={15} /></button>
                      <button type="button" className="btn btn-ghost" disabled={k === g.rows.length - 1} onClick={() => move(s.index, 1)} aria-label="Move down"><ArrowDown size={15} /></button>
                      <button type="button" className="btn btn-ghost" onClick={() => setSelected((cur) => cur.filter((_, i) => i !== s.index))} aria-label={`Remove ${s.name}`}><X size={15} /></button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <LotSheetImport open={sheetOpen} onClose={() => setSheetOpen(false)} auctionId={auction?.id}
        onSaved={(entries) => { setSelected(entries); setChecked(new Set()); }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
function PaymentStep({ value, onChange, auction, details, rules, selected, teamCount }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  const payments = usePaymentsEnabled();
  return (
    <div className="stack-lg">
      <div className="card">
        <div className="card-head"><h2>{payments ? 'Entry and prize' : 'Prize and banner'}</h2></div>
        <div className="card-pad form-grid">
          {payments && <Field label="Entry fee per team (₹)" hint={Number(value.entryFee) > 0 ? `Teams pay ${rupees(value.entryFee)} and upload a payment screenshot.` : 'Leave 0 for a free auction.'}>
            {(id) => <input id={id} type="number" min="0" inputMode="numeric" className="input" value={value.entryFee} onChange={(e) => set('entryFee', e.target.value)} />}
          </Field>}
          <Field label="Prize for the winner (₹)" hint="Optional.">{(id) => <input id={id} type="number" min="0" inputMode="numeric" className="input" value={value.prize} onChange={(e) => set('prize', e.target.value)} />}</Field>
          {payments && <Field label="Payment QR code" hint={Number(value.entryFee) > 0 ? 'Teams scan this to pay the entry fee.' : 'Only needed when there is an entry fee.'}>
            <ImageUpload value={value.paymentQrFileId} onChange={(v) => set('paymentQrFileId', v)} maxSide={800} shape="tall" label="Upload QR" />
          </Field>}
          <Field label="Banner image" hint="Optional. Shown on the auction page. Without one, the Lord's photo is used.">
            <ImageUpload value={value.bannerFileId} onChange={(v) => set('bannerFileId', v)} maxSide={1600} shape="wide" label="Upload banner" />
          </Field>
        </div>
      </div>
      <div className="card">
        <div className="card-head"><h2>Summary</h2>{auction && <StatusBadge status={auction.status} />}</div>
        <div className="card-pad stack">
          <dl className="kv" style={{ margin: 0 }}>
            <div><dt>Auction</dt><dd style={{ fontSize: 20 }}>{details.name || '—'}</dd></div>
            <div><dt>Teams</dt><dd>{teamCount} <small>of {details.maxTeams} max</small></dd></div>
            <div><dt>Purse per team</dt><dd>{money(crToLakhs(rules.purseCr))}</dd></div>
            <div><dt>Squad size</dt><dd>{rules.squadMin}–{rules.squadMax}</dd></div>
            <div><dt>Players</dt><dd>{selected.length}</dd></div>
            {payments && <div><dt>Entry fee</dt><dd>{Number(value.entryFee) > 0 ? rupees(value.entryFee) : 'Free'}</dd></div>}
          </dl>
          {selected.length === 0 && <Alert kind="warn">Add at least one player before you publish.</Alert>}
          {payments && Number(value.entryFee) > 0 && !value.paymentQrFileId && <Alert kind="info">You set an entry fee but no payment QR. Teams will only see your contact phone.</Alert>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export default function AuctionEditor() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(Math.min(LAST, Math.max(0, Number(params.get('step') || 1) - 1)));
  const [auction, setAuction] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState(null);
  const [details, setDetails] = useState({ name: '', description: '', scheduledAt: '', venue: '', contactPhone: '', maxTeams: 10 });
  const [rules, setRules] = useState({ ...DEFAULT_RULES, purseCr: lakhsToCr(DEFAULT_RULES.purse) });
  const [selected, setSelected] = useState([]);
  const [teams, setTeams] = useState([]);
  const [pick, setPick] = useState(() => initialPick([]));
  const [payment, setPayment] = useState({ entryFee: 0, prize: 0, paymentQrFileId: null, bannerFileId: null });
  const paymentsOn = usePaymentsEnabled();
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return undefined;
    const ctrl = new AbortController();
    setLoading(true);
    Promise.all([api.get(`/auctions/${id}`, { signal: ctrl.signal }), api.get(`/auctions/${id}/lots`, { signal: ctrl.signal }), api.get(`/auctions/${id}/teams`, { signal: ctrl.signal })])
      .then(([{ auction: a }, { items }, { items: teamItems }]) => {
        if (a.myRole && a.myRole !== 'organiser') { navigate(`/auctions/${id}`, { replace: true }); return; }
        setAuction(a);
        setDetails({ name: a.name || '', description: a.description || '', scheduledAt: toLocalInput(a.scheduledAt), venue: a.venue || '', contactPhone: a.contactPhone || '', maxTeams: a.maxTeams || 8 });
        const r = { ...DEFAULT_RULES, ...(a.rules || {}), mode: a.mode || 'online' };
        setRules({ ...r, purseCr: lakhsToCr(r.purse) });
        setPayment({ entryFee: a.entryFee || 0, prize: a.prize || 0, paymentQrFileId: a.paymentQrFileId || null, bannerFileId: a.bannerFileId || null });
        setSelected(items.filter((l) => l.playerId).map(lotToEntry));
        setTeams(teamItems);
        setPick(initialPick(teamItems));
      })
      .catch((e) => { if (e.name !== 'AbortError') setLoadError(e); })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [id, navigate]);

  const isLocked = locked(auction?.status);

  const validateDetails = () => {
    const e = {};
    if (details.name.trim().length < 3) e.name = 'Give the auction a name of at least 3 characters.';
    if (!details.scheduledAt) e.scheduledAt = 'Choose when the auction starts.';
    const t = Number(details.maxTeams);
    if (!Number.isInteger(t) || t < 2 || t > 16) e.maxTeams = 'Choose between 2 and 16 teams.';
    return e;
  };
  const validateRules = () => {
    const e = {};
    if (!(crToLakhs(rules.purseCr) > 0)) e.purse = 'Enter a purse above zero.';
    const min = Number(rules.squadMin);
    const max = Number(rules.squadMax);
    const os = Number(rules.overseasMax);
    const timer = Number(rules.bidTimerSec);
    if (!Number.isInteger(min) || min < 1) e.squadMin = 'Enter at least 1.';
    if (!Number.isInteger(max) || max < 1) e.squadMax = 'Enter at least 1.';
    else if (max < min) e.squadMax = 'Must be at least the minimum squad size.';
    if (!Number.isInteger(os) || os < 0) e.overseasMax = 'Enter 0 or more.';
    else if (os > max) e.overseasMax = 'Cannot be more than the maximum squad size.';
    if (!Number.isInteger(timer) || timer < 0 || timer > 300) e.bidTimerSec = 'Enter between 0 and 300 seconds.';
    let prev = 0;
    for (let i = 0; i < rules.increments.length; i++) {
      const stepVal = Number(rules.increments[i].step);
      if (!Number.isInteger(stepVal) || stepVal < 1) { e.increments = 'Every step must be a whole number of lakhs, at least 1.'; break; }
      if (i < rules.increments.length - 1) {
        const upto = Number(rules.increments[i].upto);
        if (!Number.isInteger(upto) || upto <= prev) { e.increments = 'Price limits must be whole lakhs and go up from row to row.'; break; }
        prev = upto;
      }
    }
    return e;
  };

  const rulesBody = () => ({
    purse: crToLakhs(rules.purseCr), squadMin: Number(rules.squadMin), squadMax: Number(rules.squadMax), overseasMax: Number(rules.overseasMax),
    ...(rules.mode === 'room'
      ? { bidTimerSec: 0, autoSell: false, autoRequeue: false }
      : { bidTimerSec: Number(rules.bidTimerSec), autoSell: Number(rules.bidTimerSec) > 0 && !!rules.autoSell, autoRequeue: !!rules.autoRequeue }),
    enforceReserve: !!rules.enforceReserve,
    increments: rules.increments.map((r, i, a) => ({ upto: i === a.length - 1 ? null : Number(r.upto), step: Number(r.step) })),
  });

  /** Saves the current step. Returns the auction id on success, null when validation fails. */
  const saveStep = async (s = step) => {
    setError('');
    if (s === 0) {
      const e = validateDetails();
      setErrors(e);
      if (Object.keys(e).length) return null;
      const body = { name: details.name.trim(), description: details.description.trim(), venue: details.venue.trim(), contactPhone: details.contactPhone.trim(), scheduledAt: new Date(details.scheduledAt).toISOString(), maxTeams: Number(details.maxTeams) };
      const { auction: a } = auction ? await api.patch(`/auctions/${auction.id}`, body) : await api.post('/auctions', { ...body, mode: rules.mode, rules: rulesBody() });
      setAuction(a);
      return a.id;
    }
    if (s === 1) {
      if (isLocked) return auction.id;
      const e = validateRules();
      setErrors(e);
      if (Object.keys(e).length) return null;
      const { auction: a } = await api.patch(`/auctions/${auction.id}`, { rules: rulesBody(), mode: rules.mode });
      setAuction(a);
      return a.id;
    }
    if (s === 2) {
      if (isLocked) return auction.id;
      const bad = selected.find((x) => !(Number(x.basePrice) > 0) || !Number.isInteger(Number(x.basePrice)));
      if (bad) { setError(`Base price for ${bad.name} must be a whole number of lakhs above zero.`); return null; }
      const counter = {};
      await api.put(`/auctions/${auction.id}/lots`, {
        lots: selected.map((x) => ({ playerId: x.playerId, basePrice: Number(x.basePrice), set: x.set, order: (counter[x.set] = (counter[x.set] || 0) + 1) })),
      });
      const { auction: a } = await api.get(`/auctions/${auction.id}`);
      setAuction(a);
      return a.id;
    }
    if (s === 3) {
      if (isLocked) return auction.id;
      await saveTeamPick(auction, teams, pick);
      const [{ auction: a }, { items }] = await Promise.all([api.get(`/auctions/${auction.id}`), api.get(`/auctions/${auction.id}/teams`)]);
      setAuction(a);
      setTeams(items);
      setPick(initialPick(items));
      return a.id;
    }
    const { auction: a } = await api.patch(`/auctions/${auction.id}`, {
      entryFee: paymentsOn ? Math.max(0, Math.round(Number(payment.entryFee) || 0)) : 0, prize: Math.max(0, Math.round(Number(payment.prize) || 0)),
      paymentQrFileId: payment.paymentQrFileId, bannerFileId: payment.bannerFileId,
    });
    setAuction(a);
    return a.id;
  };

  const run = async (fn) => {
    setSaving(true);
    try { await fn(); } catch (e) { setError(e.message); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setSaving(false); }
  };

  const goTo = (target) => run(async () => {
    const savedId = await saveStep();
    if (!savedId) return;
    if (!id) navigate(`/auctions/${savedId}/edit?step=${target + 1}`, { replace: true });
    else setParams({ step: String(target + 1) }, { replace: true });
    setStep(target);
    setErrors({});
    window.scrollTo({ top: 0 });
  });

  const finish = (publish) => run(async () => {
    const savedId = await saveStep(LAST);
    if (!savedId) return;
    if (publish) {
      if (selected.length === 0) { setError('Add at least one player before you publish.'); setStep(2); return; }
      if (teams.filter((t) => t.status === 'approved').length < 2 && auction?.mode === 'room') { setError('Add at least two teams before you publish.'); setStep(3); return; }
      await api.post(`/auctions/${savedId}/publish`);
      notify.success('Auction published. Share the code with your teams.');
    } else notify.success(auction?.status === 'draft' ? 'Draft saved' : 'Changes saved');
    navigate(`/auctions/${savedId}`);
  });

  if (loading) return <div className="page-center"><Spinner /></div>;
  if (loadError) {
    return (
      <div className="container page">
        <Alert>{loadError.status === 404 ? 'This auction does not exist or was deleted.' : loadError.message}</Alert>
        <div style={{ marginTop: 16 }}><Link to="/dashboard" className="btn">Back to dashboard</Link></div>
      </div>
    );
  }

  const isDraft = !auction || auction.status === 'draft';

  return (
    <div className="container page">
      <Link to={auction ? `/auctions/${auction.id}` : '/dashboard'} className="back-link"><ArrowLeft />{auction ? 'Back to auction' : 'Back to dashboard'}</Link>
      <div className="page-head" style={{ marginTop: 12 }}>
        <div>
          <h1>{auction ? (isDraft ? 'Finish your auction' : 'Edit auction') : 'Create an auction'}</h1>
          <p className="muted">{auction ? auction.name : 'Five short steps. Your work is saved at every step.'}</p>
        </div>
        {isLocked && <span className="badge badge-wait"><Lock size={13} />Rules and players are locked</span>}
      </div>

      <div className="wizard">
        <nav className="wizard-steps" aria-label="Steps">
          {STEPS.map((s, i) => (
            <button key={s.label} className={`wstep ${i < step ? 'done' : ''}`} aria-current={i === step ? 'step' : undefined} disabled={(i > 0 && !auction) || saving}
              onClick={() => (i === step ? null : goTo(i))}>
              <span className="wstep-n">{i < step ? <Check size={15} /> : i + 1}</span>
              <span><span className="wstep-label">{s.label}</span><br /><span className="wstep-sub">{s.sub}</span></span>
            </button>
          ))}
        </nav>

        <div className="wizard-body">
          <Alert>{error}</Alert>
          {step === 0 && <DetailsStep value={details} onChange={setDetails} errors={errors} />}
          {step === 1 && <RulesStep rules={rules} onChange={setRules} errors={errors} readOnly={isLocked} />}
          {step === 2 && <PlayersStep auction={auction} selected={selected} setSelected={setSelected} readOnly={isLocked} />}
          {step === 3 && <TeamsStep auction={auction} teams={teams} pick={pick} setPick={setPick} readOnly={isLocked}
            reload={async () => { const { items } = await api.get(`/auctions/${auction.id}/teams`); setTeams(items); }} />}
          {step === LAST && <PaymentStep value={payment} onChange={setPayment} auction={auction} details={details} rules={rules} selected={selected} teamCount={teams.filter((t) => t.status === 'approved').length} />}

          <div className="wizard-foot">
            {step > 0 ? <Button onClick={() => goTo(step - 1)} disabled={saving}><ArrowLeft />Back</Button> : <span />}
            {step < LAST ? (
              <Button variant="primary" size="lg" loading={saving} onClick={() => goTo(step + 1)}>
                {step === 0 && !auction ? 'Create and continue' : 'Save and continue'}
              </Button>
            ) : (
              <div className="row wrap">
                {isDraft ? (
                  <>
                    <Button size="lg" onClick={() => finish(false)} disabled={saving}>Save draft</Button>
                    <Button variant="primary" size="lg" loading={saving} onClick={() => finish(true)} disabled={selected.length === 0}>Publish auction</Button>
                  </>
                ) : (
                  <Button variant="primary" size="lg" loading={saving} onClick={() => finish(false)}>Save changes</Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
