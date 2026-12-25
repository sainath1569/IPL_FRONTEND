import { EmptyState, Modal, PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import { money } from '../../lib/format.js';
import { remainingOf } from '../../lib/live.js';
import { Users } from 'lucide-react';

export function SquadModal({ team, room, onClose }) {
  if (!team) return null;
  const rules = room.auction?.rules || {};
  const squad = room.squadOf(team.id);
  return (
    <Modal open={!!team} onClose={onClose} title={team.name}>
      <div className="lv-squad-head">
        <TeamMark team={team} size={52} />
        <dl className="lv-mystats grow">
          <div><dt>Purse left</dt><dd className="num">{money(remainingOf(team, rules))}</dd></div>
          <div><dt>Spent</dt><dd className="num">{money(team.spent || 0)}</dd></div>
          <div><dt>Squad</dt><dd className="num">{team.count || 0}<small>/{rules.squadMax}</small></dd></div>
          <div><dt>Overseas</dt><dd className="num">{team.overseasCount || 0}<small>/{rules.overseasMax}</small></dd></div>
        </dl>
      </div>
      {squad.length === 0 ? (
        <EmptyState icon={Users} title="No players bought yet" />
      ) : (
        <ul className="lv-squad">
          {squad.map((l) => (
            <li key={l.id}>
              <PlayerPhoto src={l.imageUrl} name={l.name} size={34} />
              <span className="grow truncate"><strong>{l.name}</strong> <span className="muted small">{l.role}{l.overseas ? ' · Overseas' : ''}</span></span>
              <span className="num">{money(l.soldPrice)}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** Every team with purse bar, squad and overseas counts. Click opens the squad. */
export default function TeamsList({ room, onOpenTeam }) {
  const { approvedTeams, auction, live, onlineTeamIds, myTeam } = room;
  const rules = auction?.rules || {};
  if (!approvedTeams.length) return <EmptyState icon={Users} title="No teams yet" />;
  return (
    <ul className="lv-teams">
      {approvedTeams.map((t) => {
        const remaining = remainingOf(t, rules);
        const pct = rules.purse ? Math.min(100, ((t.spent || 0) / rules.purse) * 100) : 0;
        const leading = live?.bid?.teamId === t.id;
        return (
          <li key={t.id}>
            <button type="button" className={`lv-team ${leading ? 'is-leading' : ''} ${myTeam?.id === t.id ? 'is-mine' : ''}`} style={{ '--team': t.color || '#4a4441' }} onClick={() => onOpenTeam(t)}>
              <span className="lv-team-mark">
                <TeamMark team={t} size={36} />
                <span className={`lv-online ${onlineTeamIds.has(t.id) ? 'is-on' : ''}`} title={onlineTeamIds.has(t.id) ? 'Online' : 'Offline'} />
              </span>
              <span className="lv-team-body">
                <span className="row-between">
                  <span className="lv-team-name truncate">{t.name}</span>
                  <span className="num lv-team-purse">{money(remaining)}</span>
                </span>
                <span className="lv-purse-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
                <span className="row-between tiny muted">
                  <span>{t.count || 0}/{rules.squadMax} players</span>
                  <span>{t.overseasCount || 0}/{rules.overseasMax} overseas</span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
