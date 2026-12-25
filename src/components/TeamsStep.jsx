import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api } from '../lib/api.js';
import TeamFormModal from './TeamFormModal.jsx';
import { Alert, Button, TeamMark } from './ui.jsx';

/** The ten IPL franchises, ticked by default in a new auction. Logos ship with the app (src/assets/teams). */
export const IPL_TEAMS = [
  { name: 'Chennai Super Kings', shortName: 'CSK', color: '#f9cd05' },
  { name: 'Mumbai Indians', shortName: 'MI', color: '#004ba0' },
  { name: 'Royal Challengers Bengaluru', shortName: 'RCB', color: '#d1171b' },
  { name: 'Kolkata Knight Riders', shortName: 'KKR', color: '#3a225d' },
  { name: 'Sunrisers Hyderabad', shortName: 'SRH', color: '#f26522' },
  { name: 'Delhi Capitals', shortName: 'DC', color: '#17479e' },
  { name: 'Rajasthan Royals', shortName: 'RR', color: '#ea1a85' },
  { name: 'Punjab Kings', shortName: 'PBKS', color: '#dd1f2d' },
  { name: 'Gujarat Titans', shortName: 'GT', color: '#1b2133' },
  { name: 'Lucknow Super Giants', shortName: 'LSG', color: '#00a0e3' },
];
const IPL_CODES = new Set(IPL_TEAMS.map((t) => t.shortName));

const live = (t) => t.status !== 'rejected';
/** An IPL team already in the auction: same short code and the IPL name. */
export const iplCodeOf = (t) => (IPL_CODES.has(t.shortName) && IPL_TEAMS.find((x) => x.shortName === t.shortName).name.toLowerCase() === t.name.toLowerCase() ? t.shortName : null);

/** The ticks to show when the step opens: every IPL team for an auction with no teams yet, else the ones it has. */
export const initialPick = (teams) => {
  const mine = teams.filter(live);
  return new Set(mine.length ? mine.map(iplCodeOf).filter(Boolean) : IPL_TEAMS.map((t) => t.shortName));
};

/** Adds the ticked IPL teams that are missing and removes the unticked ones. Raises max teams when needed. */
export async function saveTeamPick(auction, teams, pick) {
  const mine = teams.filter(live);
  const have = new Map(mine.map((t) => [iplCodeOf(t), t]).filter(([k]) => k));
  const removable = ['draft', 'upcoming'].includes(auction.status);
  const toRemove = removable ? [...have].filter(([k, t]) => !pick.has(k) && !t.count && !t.ownerId).map(([, t]) => t) : [];
  const toAdd = IPL_TEAMS.filter((t) => pick.has(t.shortName) && !have.has(t.shortName));
  for (const t of toRemove) await api.del(`/auctions/${auction.id}/teams/${t.id}`);
  const total = mine.filter((t) => t.status === 'approved').length - toRemove.length + toAdd.length;
  if (total > auction.maxTeams) {
    if (total > 16) throw new Error(`An auction can have at most 16 teams. Untick ${total - 16} of them.`);
    await api.patch(`/auctions/${auction.id}`, { maxTeams: total });
  }
  for (const t of toAdd) {
    await api.post(`/auctions/${auction.id}/teams/direct`, { name: t.name, shortName: t.shortName, color: t.color, logoUrl: `/teams/${t.shortName.toLowerCase()}.png` });
  }
}

export default function TeamsStep({ auction, teams, pick, setPick, reload, readOnly }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const own = teams.filter((t) => live(t) && !iplCodeOf(t));
  const room = auction?.mode === 'room';
  const toggle = (code) => setPick((cur) => {
    const next = new Set(cur);
    if (next.has(code)) next.delete(code); else next.add(code);
    return next;
  });
  const removeOwn = async (t) => {
    setError('');
    try { await api.del(`/auctions/${auction.id}/teams/${t.id}`); await reload(); } catch (e) { setError(e.message); }
  };
  const count = pick.size + own.length;

  return (
    <div className="stack-lg">
      <div className="card">
        <div className="card-head">
          <h2>IPL teams</h2>
          {!readOnly && (
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="link-btn" onClick={() => setPick(new Set(IPL_TEAMS.map((t) => t.shortName)))}>Tick all</button>
              <span className="muted">·</span>
              <button type="button" className="link-btn" onClick={() => setPick(new Set())}>Clear</button>
            </div>
          )}
        </div>
        <div className="card-pad stack">
          <p className="help" style={{ margin: 0 }}>
            All ten come ticked, with their logos and colours. Untick any you don't need.
            {room ? ' In an in-room auction you sell to these teams from your screen.' : ' Teams without an owner are bid for by you. Owners can also join with the auction code.'}
          </p>
          <div className="ipl-pick">
            {IPL_TEAMS.map((t) => {
              const on = pick.has(t.shortName);
              return (
                <button key={t.shortName} type="button" className={`ipl-team ${on ? 'is-on' : ''}`} aria-pressed={on} disabled={readOnly} onClick={() => toggle(t.shortName)}>
                  <TeamMark team={t} size={40} />
                  <span className="ipl-team-name"><strong>{t.shortName}</strong><small>{t.name}</small></span>
                  <span className="ipl-team-tick">{on && <Check size={14} />}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Your own teams</h2>
          {!readOnly && <Button size="sm" onClick={() => setAdding(true)}><Plus />Add a team</Button>}
        </div>
        <div className="card-pad stack">
          <Alert>{error}</Alert>
          {own.length === 0 ? (
            <p className="help" style={{ margin: 0 }}>Playing with your own names, like colleges or office teams? Add them here with their own logo. You can also upload a teams Excel on the auction page later.</p>
          ) : (
            <div className="own-teams">
              {own.map((t) => (
                <div key={t.id} className="own-team">
                  <TeamMark team={t} size={36} />
                  <span className="grow"><strong>{t.name}</strong>{t.status === 'pending' && <small className="muted"> · waiting for approval</small>}</span>
                  {!readOnly && <button type="button" className="btn btn-ghost" onClick={() => removeOwn(t)} aria-label={`Remove ${t.name}`}><X size={15} /></button>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="muted" style={{ margin: 0 }}>
        {count} team{count === 1 ? '' : 's'} in this auction.{count > (auction?.maxTeams || 0) && count <= 16 ? ` The maximum goes up from ${auction.maxTeams} to ${count} when you save.` : ''}
        {count > 16 ? ' An auction can have at most 16 teams.' : ''}
      </p>

      <TeamFormModal open={adding} mode="direct" auction={auction}
        takenColors={teams.filter(live).map((t) => (t.color || '').toLowerCase())}
        onClose={() => setAdding(false)} onSaved={async () => { setAdding(false); await reload(); }} />
    </div>
  );
}
