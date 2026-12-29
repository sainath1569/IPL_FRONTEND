import { usePaymentsEnabled } from '../lib/appConfig.js';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  CalendarDays, Check, Copy, Download, Eye, Gavel, Link2, MapPin, Pencil, Phone, Plus, Radio, Send, ShieldCheck,
  Timer, Trash2, Trophy, Upload, User, Users, Wallet, X,
} from 'lucide-react';
import { api, fileUrl } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { copyText, useFetch } from '../lib/useFetch.js';
import { dateTime, money } from '../lib/format.js';
import { TEAM_GUIDE, downloadLots, downloadTeams, parseTeamRow } from '../lib/sheets.js';
import TeamFormModal from '../components/TeamFormModal.jsx';
import LotSheetImport from '../components/LotSheetImport.jsx';
import SheetImport from '../components/SheetImport.jsx';
import { Alert, Button, EmptyState, Modal, PlayerPhoto, Spinner, StatusBadge, TeamMark, notify, useConfirm } from '../components/ui.jsx';
import { lotToEntry } from './AuctionEditor.jsx';
import lords from '../assets/lords.jpg';

const isRunning = (s) => s === 'live' || s === 'paused';
const editable = (s) => s === 'draft' || s === 'upcoming';
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function incrementsText(inc = []) {
  if (!inc.length) return 'Bids rise in fixed steps.';
  return inc.map((r, i) => (r.upto == null
    ? `${i ? 'then ' : ''}${money(r.step)} at a time${i ? ` above ${money(inc[i - 1].upto)}` : ''}`
    : `${money(r.step)} at a time below ${money(r.upto)}`)).join(', ') + '.';
}

/* ------------------------------------------------------------------ */
function Overview({ a }) {
  const r = a.rules || {};
  const payments = usePaymentsEnabled();
  return (
    <div className="stack-lg">
      <dl className="kv" style={{ margin: 0 }}>
        <div><dt>Purse per team</dt><dd>{money(r.purse)}</dd></div>
        <div><dt>Squad size</dt><dd>{r.squadMin}–{r.squadMax} <small>players</small></dd></div>
        <div><dt>Overseas limit</dt><dd>{r.overseasMax} <small>per squad</small></dd></div>
        <div><dt>Teams</dt><dd>{a.counts?.teams ?? 0}<small> of {a.maxTeams}</small></dd></div>
        <div><dt>Players</dt><dd>{a.counts?.lots ?? 0}</dd></div>
        {payments && <div><dt>Entry fee</dt><dd>{a.entryFee > 0 ? rupees(a.entryFee) : 'Free'}</dd></div>}
        {a.prize > 0 && <div><dt>Prize</dt><dd>{rupees(a.prize)}</dd></div>}
      </dl>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-head"><h2>How bidding works</h2></div>
          <div className="card-pad">
            <ul className="rule-lines">
              <li><Wallet /><span>Every team starts with {money(r.purse)} and must buy between {r.squadMin} and {r.squadMax} players, with at most {r.overseasMax} from overseas.</span></li>
              <li><Gavel /><span>The first bid is the player's base price. After that, bids rise {incrementsText(r.increments)}</span></li>
              <li><Timer /><span>{r.bidTimerSec > 0 ? `Teams have ${r.bidTimerSec} seconds to answer each bid. ${r.autoSell ? 'When the clock runs out the player is sold to the highest bidder, or goes unsold.' : 'When the clock runs out, the organiser brings the hammer down.'}` : 'There is no timer. The organiser decides when to sell.'}</span></li>
              {r.enforceReserve && <li><ShieldCheck /><span>A team cannot bid so much that it could no longer afford a full squad at base prices.</span></li>}
            </ul>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>About</h2></div>
          <div className="card-pad stack">
            {a.description ? <p style={{ whiteSpace: 'pre-wrap', color: 'var(--text-2)' }}>{a.description}</p> : <p className="muted">The organiser has not added a description.</p>}
            <ul className="rule-lines">
              <li><CalendarDays /><span>{dateTime(a.scheduledAt) || 'Date not set'}</span></li>
              {a.venue && <li><MapPin /><span>{a.venue}</span></li>}
              <li><User /><span>Organised by {a.organiser?.name}</span></li>
              {a.contactPhone && <li><Phone /><span><a className="link" href={`tel:${a.contactPhone}`}>{a.contactPhone}</a></span></li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function TeamsTab({ a, teams, organiser, userId, onChanged }) {
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [proof, setProof] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [confirm, dialog] = useConfirm();
  const approved = teams.filter((t) => t.status === 'approved');
  const pending = teams.filter((t) => t.status === 'pending');
  const rejected = teams.filter((t) => t.status === 'rejected');
  const purse = a.rules?.purse || 0;
  const canEdit = organiser && editable(a.status);

  const act = async (team, action) => {
    setBusyId(team.id);
    try {
      if (action === 'remove') {
        const ok = await confirm({ title: `Remove ${team.name}?`, body: team.status === 'pending' ? 'The request is deleted. The team can send a new one.' : 'The team leaves the auction.', confirmText: 'Remove team', danger: true });
        if (!ok) return;
        await api.del(`/auctions/${a.id}/teams/${team.id}`);
        notify.success(`${team.name} removed`);
      } else {
        await api.post(`/auctions/${a.id}/teams/${team.id}/${action}`);
        notify.success(action === 'approve' ? `${team.name} approved` : `${team.name} rejected`);
      }
      setProof(null);
      onChanged();
    } catch (e) {
      notify.error(e);
    } finally {
      setBusyId(null);
    }
  };

  const row = (t, actions) => (
    <div className="team-row" key={t.id}>
      <TeamMark team={t} size={44} />
      <div className="grow truncate">
        <div className="row" style={{ gap: 8 }}><strong className="truncate">{t.name}</strong>{t.ownerId === userId && <span className="badge badge-wait">Your team</span>}</div>
        <div className="tiny muted truncate">{[t.shortName, t.ownerEmail || (t.ownerId ? null : 'Organiser bids for this team'), organiser ? t.phone : null].filter(Boolean).join(', ')}</div>
        {t.status === 'approved' && (
          <div style={{ maxWidth: 360 }}>
            <div className="purse-bar" aria-hidden="true"><span style={{ width: `${purse ? Math.min(100, (t.spent / purse) * 100) : 0}%` }} /></div>
          </div>
        )}
      </div>
      {t.status === 'approved' && (
        <div style={{ textAlign: 'right' }} className="hide-xs">
          <div className="num" style={{ fontSize: 19 }}>{money(t.remaining)}</div>
          <div className="tiny muted">left, {t.count} player{t.count === 1 ? '' : 's'}</div>
        </div>
      )}
      {actions}
    </div>
  );

  return (
    <div className="stack-lg">
      {organiser && (
        <div className="row-between wrap">
          <p className="help">{canEdit ? 'Approve requests, or add teams yourself for people bidding in the same room.' : 'Teams are fixed once the auction starts.'}</p>
          <div className="row wrap">
            <Button onClick={() => downloadTeams(a.name, teams.filter((t) => !t.claimOf)).catch(notify.error)} disabled={!teams.length}><Download />Download teams</Button>
            {canEdit && <Button onClick={() => setUploading(true)}><Upload />Upload teams</Button>}
            {canEdit && <Button variant="primary" onClick={() => setAdding(true)} disabled={approved.length >= a.maxTeams}><Plus />Add team</Button>}
          </div>
        </div>
      )}

      {organiser && pending.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Join requests</h2><span className="badge badge-wait">{pending.length} waiting</span></div>
          {pending.map((t) => row(t, (
            <div className="row wrap" style={{ gap: 6, justifyContent: 'flex-end' }}>
              {t.paymentProofFileId && <Button size="sm" onClick={() => setProof(t)}><Eye />Payment</Button>}
              <Button size="sm" variant="danger" loading={busyId === t.id} onClick={() => act(t, 'reject')} aria-label={`Reject ${t.name}`}><X />Reject</Button>
              <Button size="sm" variant="success" loading={busyId === t.id} onClick={() => act(t, 'approve')} disabled={!t.claimOf && approved.length >= a.maxTeams} aria-label={`Approve ${t.name}`}><Check />Approve</Button>
            </div>
          )))}
        </div>
      )}

      <div className="card">
        <div className="card-head"><h2>Teams</h2><span className="muted small">{approved.length} of {a.maxTeams}</span></div>
        {approved.length === 0 ? (
          <EmptyState icon={Users} title="No teams yet">{organiser ? 'Share the auction code so teams can ask to join, or add teams yourself.' : 'Teams appear here once the organiser approves them.'}</EmptyState>
        ) : approved.map((t) => row(t, canEdit ? <button className="btn btn-ghost icon-btn" onClick={() => act(t, 'remove')} aria-label={`Remove ${t.name}`}><Trash2 size={16} /></button> : null))}
      </div>

      {!organiser && pending.filter((t) => t.ownerId === userId).map((t) => (
        <Alert kind="info" key={t.id}>Your request for <strong>{t.name}</strong> is waiting for the organiser.</Alert>
      ))}
      {rejected.filter((t) => organiser || t.ownerId === userId).length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Rejected</h2></div>
          {rejected.filter((t) => organiser || t.ownerId === userId).map((t) => row(t, canEdit ? <button className="btn btn-ghost icon-btn" onClick={() => act(t, 'remove')} aria-label={`Delete ${t.name}`}><Trash2 size={16} /></button> : <StatusBadge status="rejected" />))}
        </div>
      )}

      <TeamFormModal open={adding} mode="direct" auction={a} takenColors={teams.filter((t) => t.status !== 'rejected').map((t) => (t.color || '').toLowerCase())}
        onClose={() => setAdding(false)} onSaved={(t) => { setAdding(false); notify.success(`${t.name} added`); onChanged(); }} />
      <Modal open={!!proof} onClose={() => setProof(null)} title={proof ? `Payment from ${proof.name}` : ''}
        footer={proof && <>
          <Button variant="danger" loading={busyId === proof.id} onClick={() => act(proof, 'reject')}><X />Reject</Button>
          <Button variant="success" loading={busyId === proof.id} onClick={() => act(proof, 'approve')}><Check />Approve</Button>
        </>}>
        {proof && <img className="proof-img" src={fileUrl(proof.paymentProofFileId)} alt={`Payment screenshot from ${proof.name}`} />}
      </Modal>
      <SheetImport open={uploading} onClose={() => setUploading(false)} title="Upload teams from Excel"
        intro={<>One team per row. A row with a Team ID, or the same name as a team already here, updates that team; other rows are added.</>}
        guide={TEAM_GUIDE}
        onTemplate={() => downloadTeams(a.name, teams.length ? teams : [{ name: 'Chennai Kings', shortName: 'CK', color: '#c8102e', phone: '', ownerEmail: '' }])}
        parseRow={parseTeamRow}
        columns={[
          { header: 'Team', render: (v) => <span className="row" style={{ gap: 8 }}><TeamMark team={v} size={26} />{v.name || '—'}</span> },
          { header: 'Short', render: (v) => v.shortName || <span className="muted">auto</span> },
          { header: 'Phone', render: (v) => v.phone || '' },
          { header: 'Owner email', render: (v) => v.ownerEmail || '' },
          { header: 'Action', render: (v) => (v.id || teams.some((t) => t.name.toLowerCase() === v.name.toLowerCase()) ? 'Update' : 'Add') },
        ]}
        confirmLabel={(n) => `Save ${n} team${n === 1 ? '' : 's'}`}
        onConfirm={async (rows) => {
          const res = await api.post(`/auctions/${a.id}/teams/bulk`, { teams: rows });
          onChanged();
          return res;
        }} />
      {dialog}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function PlayersTab({ a, lots, teams, organiser, onChanged }) {
  const [uploading, setUploading] = useState(false);
  const teamById = useMemo(() => Object.fromEntries(teams.map((t) => [t.id, t])), [teams]);
  const groups = useMemo(() => {
    const order = [];
    const map = new Map();
    for (const l of lots) {
      const s = l.set || 'Main';
      if (!map.has(s)) { map.set(s, []); order.push(s); }
      map.get(s).push(l);
    }
    return order.map((name) => ({ name, lots: map.get(name) }));
  }, [lots]);
  const canEdit = organiser && editable(a.status);

  return (
    <div className="stack-lg">
      {organiser && (
        <div className="row-between wrap">
          <p className="help">{canEdit ? 'Change the list here, in the editor, or in Excel.' : 'The player list is fixed once the auction starts.'}</p>
          <div className="row wrap">
            <Button onClick={() => downloadLots(a.name, lots.map(lotToEntry)).catch(notify.error)} disabled={!lots.length}><Download />Download sheet</Button>
            {canEdit && <Button onClick={() => setUploading(true)}><Upload />Upload sheet</Button>}
            {canEdit && <Link to={`/auctions/${a.id}/edit?step=3`} className="btn btn-primary"><Pencil />Edit players</Link>}
          </div>
        </div>
      )}
      <div className="card">
        {lots.length === 0 ? (
          <EmptyState icon={Users} title="No players yet" action={canEdit && <Link to={`/auctions/${a.id}/edit?step=3`} className="btn btn-primary"><Plus />Add players</Link>}>
            {organiser ? 'Pick players from the library or upload a sheet.' : 'The organiser has not added players yet.'}
          </EmptyState>
        ) : groups.map((g) => (
          <div key={g.name}>
            <div className="lot-set-title">{g.name}<span className="tiny muted">{g.lots.length} player{g.lots.length === 1 ? '' : 's'}</span></div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Player</th><th>Role</th><th>Base</th><th>Result</th></tr></thead>
                <tbody>
                  {g.lots.map((l) => {
                    const t = teamById[l.soldTo];
                    return (
                      <tr key={l.id}>
                        <td>
                          <div className="player-cell">
                            <PlayerPhoto src={l.imageUrl} name={l.name} size={36} />
                            <div className="truncate"><div className="name truncate">{l.name}</div><div className="tiny muted">{l.country}{l.overseas ? ', overseas' : ''}</div></div>
                          </div>
                        </td>
                        <td>{l.role}</td>
                        <td className="num" style={{ fontSize: 17 }}>{money(l.basePrice)}</td>
                        <td>
                          {l.status === 'sold' ? (
                            <span className="row" style={{ gap: 8 }}><TeamMark team={t} size={26} /><span className="num" style={{ fontSize: 17 }}>{money(l.soldPrice)}</span></span>
                          ) : l.status === 'pending' ? <span className="muted small">Not yet</span> : <StatusBadge status={l.status} />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
      <LotSheetImport open={uploading} onClose={() => setUploading(false)} auctionId={a.id} onSaved={() => onChanged()} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
function SettingsTab({ a }) {
  const navigate = useNavigate();
  const [confirm, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    const ok = await confirm({ title: `Delete ${a.name}?`, body: 'The auction, its teams and its player list are deleted for everyone. This cannot be undone.', confirmText: 'Delete auction', danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      await api.del(`/auctions/${a.id}`);
      notify.success('Auction deleted');
      navigate('/dashboard');
    } catch (e) {
      notify.error(e);
      setBusy(false);
    }
  };
  return (
    <div className="stack-lg" style={{ maxWidth: 720 }}>
      <div className="card">
        <div className="card-head"><h2>Edit auction</h2></div>
        <div className="card-pad row-between wrap">
          <p className="help">Change the details, rules, players, entry fee or images.{isRunning(a.status) || a.status === 'completed' ? ' Rules and players are locked because the auction has started.' : ''}</p>
          <Link to={`/auctions/${a.id}/edit`} className="btn"><Pencil />Open editor</Link>
        </div>
      </div>
      <div className="card" style={{ borderColor: 'rgba(229, 72, 77, 0.35)' }}>
        <div className="card-head"><h2>Delete auction</h2></div>
        <div className="card-pad row-between wrap">
          <p className="help">{editable(a.status) ? 'Removes the auction for everyone.' : 'Auctions that have started cannot be deleted.'}</p>
          <Button variant="danger" onClick={remove} loading={busy} disabled={!editable(a.status)}><Trash2 />Delete auction</Button>
        </div>
      </div>
      {dialog}
    </div>
  );
}

/* ------------------------------------------------------------------ */
export default function AuctionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useSearchParams();
  const [joining, setJoining] = useState(search.get('join') === '1'); // back from signing in: go straight to picking a team
  const [publishing, setPublishing] = useState(false);
  const auctionQ = useFetch((signal) => api.get(`/auctions/${id}`, { signal }), [id, user?.id]);
  const teamsQ = useFetch((signal) => api.get(`/auctions/${id}/teams`, { signal }), [id, user?.id]);
  const lotsQ = useFetch((signal) => api.get(`/auctions/${id}/lots`, { signal }), [id]);
  const a = auctionQ.data?.auction;
  const teams = teamsQ.data?.items || [];
  const lots = lotsQ.data?.items || [];
  const reloadAll = () => { auctionQ.reload(); teamsQ.reload(); lotsQ.reload(); };

  if (auctionQ.loading && !a) return <div className="page-center"><Spinner /></div>;
  if (auctionQ.error) {
    return (
      <div className="container page">
        <div className="card" style={{ maxWidth: 560, margin: '40px auto' }}>
          <EmptyState title={auctionQ.error.status === 404 ? 'This auction does not exist' : 'Could not load the auction'}
            action={<Link to="/discover" className="btn">Browse auctions</Link>}>
            {auctionQ.error.status === 404 ? 'It may have been deleted, or the link is wrong.' : auctionQ.error.message}
          </EmptyState>
        </div>
      </div>
    );
  }
  if (!a) return null;

  const organiser = a.myRole === 'organiser';
  const myTeam = teams.find((t) => user && t.ownerId === user.id && t.status !== 'rejected');
  const banner = fileUrl(a.bannerFileId) || lords;
  const origin = window.location.origin;
  const copy = async (text, label) => {
    if (await copyText(text)) notify.success(`${label} copied`);
    else notify.error(`Could not copy. The link is ${text}`);
  };
  const full = (a.counts?.teams ?? 0) >= a.maxTeams && !teams.some((t) => t.open);
  const canJoin = !!user && !organiser && !myTeam && a.status === 'upcoming' && !!teamsQ.data && !full;
  const closeJoin = () => { setJoining(false); if (search.has('join')) setSearch({}, { replace: true }); };

  const publish = async () => {
    setPublishing(true);
    try {
      await api.post(`/auctions/${a.id}/publish`);
      notify.success('Auction published. Share the code with your teams.');
      reloadAll();
    } catch (e) {
      notify.error(e);
    } finally {
      setPublishing(false);
    }
  };

  let primary = null;
  if (organiser) {
    if (a.status === 'draft') primary = (
      <>
        <Link to={`/auctions/${a.id}/edit`} className="btn btn-lg"><Pencil />Finish setup</Link>
        <Button variant="primary" size="lg" loading={publishing} onClick={publish} disabled={!a.counts?.lots}><Send />Publish</Button>
      </>
    );
    else if (a.status === 'upcoming') primary = (
      <>
        <Link to={`/live/${a.id}`} className="btn btn-primary btn-lg"><Radio />Open live room</Link>
        <Link to={`/auctions/${a.id}/edit`} className="btn btn-lg"><Pencil />Edit</Link>
      </>
    );
    else if (isRunning(a.status)) primary = <Link to={`/live/${a.id}`} className="btn btn-primary btn-lg"><Radio />Run live room</Link>;
    else primary = <Link to={`/auctions/${a.id}/results`} className="btn btn-primary btn-lg"><Trophy />Results</Link>;
  } else if (isRunning(a.status)) {
    primary = <Link to={`/live/${a.id}`} className="btn btn-primary btn-lg"><Radio />{myTeam?.status === 'approved' ? 'Enter live room' : 'Watch live'}</Link>;
  } else if (a.status === 'completed') {
    primary = <Link to={`/auctions/${a.id}/results`} className="btn btn-primary btn-lg"><Trophy />Results</Link>;
  } else if (a.status === 'upcoming') {
    if (myTeam?.status === 'approved') primary = <><span className="badge badge-green" style={{ height: 32, padding: '0 12px' }}><Check size={14} />You are in as {myTeam.name}</span><Link to={`/live/${a.id}`} className="btn btn-lg"><Radio />Live room</Link></>;
    else if (myTeam?.status === 'pending') primary = <span className="badge badge-wait" style={{ height: 32, padding: '0 12px' }}><span className="dot" />Request sent for {myTeam.name}. Waiting for the organiser.</span>;
    else if (full) primary = <span className="badge" style={{ height: 32, padding: '0 12px' }}>Full: all {a.maxTeams} team places are taken</span>;
    else primary = <Button variant="primary" size="lg" onClick={() => (user ? setJoining(true) : navigate(`/signin?next=${encodeURIComponent(`/auctions/${a.id}?join=1`)}`))}><Users />Request to join</Button>;
  }

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'teams', label: 'Teams', count: (a.counts?.teams ?? 0) + (organiser && a.counts?.pending ? ` +${a.counts.pending}` : '') },
    { key: 'players', label: 'Players', count: a.counts?.lots ?? lots.length },
    ...(organiser ? [{ key: 'settings', label: 'Settings' }] : []),
  ];

  return (
    <>
      <header className="ad-hero">
        <img src={banner} alt="" />
        <div className="container ad-hero-inner">
          <div className="row wrap"><StatusBadge status={a.status} />{a.status === 'upcoming' && a.counts?.teams != null && <span className="badge">{a.counts.teams} of {a.maxTeams} teams</span>}</div>
          <h1>{a.name}</h1>
          <div className="ad-meta">
            {a.scheduledAt && <span><CalendarDays />{dateTime(a.scheduledAt)}</span>}
            {a.venue && <span><MapPin />{a.venue}</span>}
            <span><User />{a.organiser?.name}</span>
          </div>
          <div className="ad-actions">
            {primary}
            {a.status !== 'draft' && a.code && (
              <span className="share-code" aria-label="Share code">
                <span className="small muted">Code</span><span className="num">{a.code}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => copy(`${origin}/a/${a.code}`, 'Join link')} title="Copy join link"><Copy />Join link</button>
                <button className="btn btn-ghost btn-sm" onClick={() => copy(`${origin}/live/${a.id}`, 'Live link')} title="Copy live room link"><Link2 />Live link</button>
              </span>
            )}
          </div>
          {organiser && a.status === 'draft' && !a.counts?.lots && <p className="small" style={{ color: 'var(--text-2)' }}>Add players before you publish.</p>}
        </div>
      </header>

      <div className="container page" style={{ paddingTop: 8 }}>
        <div className="tabs" role="tablist" style={{ marginBottom: 24 }}>
          {tabs.map((t) => (
            <button key={t.key} role="tab" className="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
              {t.label}{t.count !== undefined && <span className="count">{t.count}</span>}
            </button>
          ))}
        </div>
        {tab === 'overview' && <Overview a={a} />}
        {tab === 'teams' && (teamsQ.error ? <Alert>{teamsQ.error.message}</Alert> : teamsQ.loading && !teamsQ.data ? <div className="loading-block"><Spinner /></div>
          : <TeamsTab a={a} teams={teams} organiser={organiser} userId={user?.id} onChanged={reloadAll} />)}
        {tab === 'players' && (lotsQ.error ? <Alert>{lotsQ.error.message}</Alert> : lotsQ.loading && !lotsQ.data ? <div className="loading-block"><Spinner /></div>
          : <PlayersTab a={a} lots={lots} teams={teams} organiser={organiser} onChanged={reloadAll} />)}
        {tab === 'settings' && organiser && <SettingsTab a={a} />}
      </div>

      <TeamFormModal open={joining && canJoin} mode="join" auction={a} takenColors={teams.filter((t) => t.status !== 'rejected').map((t) => (t.color || '').toLowerCase())}
        onClose={closeJoin} onSaved={(t) => { closeJoin(); notify.success(`Request sent for ${t.name}`); reloadAll(); }} />
    </>
  );
}
