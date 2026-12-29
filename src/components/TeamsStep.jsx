import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { IPL_TEAMS } from '../lib/iplTeams.js';
import TeamFormModal from './TeamFormModal.jsx';
import { Alert, Button, TeamMark } from './ui.jsx';

const IPL_CODES = new Set(IPL_TEAMS.map((t) => t.shortName));

const live = (t) => t.status !== 'rejected' && !t.claimOf; // a request for a ready-made team is not a team of its own
/** An IPL team already in the auction: same short code and the IPL name. */
export const iplCodeOf = (t) => (IPL_CODES.has(t.shortName) && IPL_TEAMS.find((x) => x.shortName === t.shortName).name.toLowerCase() === t.name.toLowerCase() ? t.shortName : null);

/** The ticks to show when the step opens: the IPL teams the auction has. Nothing is ticked on its own: people pick their team when they join. */
export const initialPick = (teams) => {
  return new Set(teams.filter(live).map(iplCodeOf).filter(Boolean));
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
            {room
              ? 'Tick the teams that are playing. You sell to them from your screen.'
              : 'You can leave this empty. People who open your join link pick a free IPL team or create their own. Tick a team only to hold a place for it: someone can still pick it when they join, and you bid for it if nobody does.'}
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
