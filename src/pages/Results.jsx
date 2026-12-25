import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Download, FileSpreadsheet, Printer, Radio, Trophy, Users } from 'lucide-react';
import { api, SERVER_URL } from '../lib/api.js';
import { money } from '../lib/format.js';
import { downloadResultsExcel } from '../lib/resultsExcel.js';
import { Alert, Button, EmptyState, PlayerPhoto, Spinner, StatusBadge, TeamMark, notify } from '../components/ui.jsx';
import '../styles/live.css';

export default function Results() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  const exportExcel = async () => {
    setExporting(true);
    try { await downloadResultsExcel(id, data); } catch (e) { notify.error(e?.message || 'Couldn’t build the Excel file.'); } finally { setExporting(false); }
  };

  useEffect(() => {
    const ctrl = new AbortController();
    setData(null);
    setError(null);
    api.get(`/auctions/${id}/results`, { signal: ctrl.signal })
      .then(setData)
      .catch((e) => { if (e.name !== 'AbortError') setError(e); });
    return () => ctrl.abort();
  }, [id]);

  useEffect(() => {
    if (data?.auction?.name) document.title = `${data.auction.name} · Results`;
  }, [data?.auction?.name]);

  const stats = useMemo(() => {
    if (!data) return null;
    const all = data.teams.flatMap((t) => (t.players || []).map((p) => ({ ...p, team: t })));
    const spent = all.reduce((s, p) => s + (p.soldPrice || 0), 0);
    const top = all.sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0))[0] || null;
    return { sold: all.length, spent, top, unsold: data.unsold?.length || 0 };
  }, [data]);

  if (error) {
    return (
      <div className="container page">
        <Alert>{error.status === 404 ? 'This auction doesn’t exist or was deleted.' : error.message}</Alert>
      </div>
    );
  }
  if (!data) return <div className="page-center"><Spinner /></div>;

  const { auction, teams, unsold } = data;
  const purse = auction.rules?.purse || 0;
  const isLive = auction.status === 'live' || auction.status === 'paused';

  return (
    <div className="container page">
      <div className="page-head">
        <div className="stack" style={{ gap: 8 }}>
          <Link to={`/auctions/${auction.id}`} className="btn btn-ghost btn-sm no-print" style={{ alignSelf: 'flex-start', marginLeft: -10 }}><ArrowLeft /> {auction.name}</Link>
          <div className="row wrap">
            <h1>Results</h1>
            <StatusBadge status={auction.status} />
          </div>
          {isLive && <p className="muted small">The auction is still running. These numbers update when you reload.</p>}
        </div>
        <div className="row wrap no-print">
          {isLive && <Link to={`/live/${auction.id}`} className="btn btn-primary"><Radio /> Watch live</Link>}
          <Button loading={exporting} onClick={exportExcel}><FileSpreadsheet /> Download Excel</Button>
          <a className="btn btn-ghost" href={`${SERVER_URL}/api/auctions/${auction.id}/results.csv`} download><Download /> CSV</a>
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}><Printer /> Print</button>
        </div>
      </div>

      {stats.sold === 0 && !unsold?.length ? (
        <div className="card">
          <EmptyState icon={Trophy} title={auction.status === 'completed' ? 'No players were sold' : 'No results yet'}
            action={<Link to={isLive ? `/live/${auction.id}` : `/auctions/${auction.id}`} className="btn">{isLive ? 'Watch the auction' : 'Back to the auction'}</Link>}>
            {auction.status === 'completed'
              ? 'This auction ended before any player was sold.'
              : `Squads, spending and the unsold list appear here as soon as the first player is sold${teams.length ? ` to one of the ${teams.length} teams` : ''}.`}
          </EmptyState>
        </div>
      ) : (<>
      <dl className="rs-stats">
        <div className="card rs-stat"><dt>Total spent</dt><dd>{money(stats.spent)}</dd></div>
        <div className="card rs-stat"><dt>Players sold</dt><dd>{stats.sold}</dd></div>
        <div className="card rs-stat">
          <dt>Most expensive</dt>
          <dd>{stats.top ? money(stats.top.soldPrice) : '—'}{stats.top && <small className="truncate">{stats.top.name} · {stats.top.team.shortName || stats.top.team.name}</small>}</dd>
        </div>
        <div className="card rs-stat"><dt>Unsold</dt><dd>{stats.unsold}</dd></div>
      </dl>

      {teams.length === 0 ? (
        <div className="card"><EmptyState icon={Users} title="No teams in this auction" /></div>
      ) : (
        <div className="rs-teams">
          {teams.map((t) => {
            const players = [...(t.players || [])].sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0));
            const remaining = t.remaining ?? purse - (t.spent || 0);
            return (
              <section key={t.id} className="card rs-team" style={{ '--team': t.color || '#4a4441' }}>
                <div className="rs-team-head">
                  <TeamMark team={t} size={44} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <h2 className="truncate">{t.name}</h2>
                    <span className="muted small">{players.length} {players.length === 1 ? "player" : "players"} · {t.overseasCount || 0} overseas</span>
                  </div>
                  <dl className="rs-team-money">
                    <div><dt>Spent</dt><dd>{money(t.spent || 0)}</dd></div>
                    <div><dt>Left</dt><dd>{money(remaining)}</dd></div>
                  </dl>
                </div>
                {players.length === 0 ? (
                  <p className="muted small" style={{ padding: 18 }}>No players bought.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Player</th><th>Role</th><th style={{ textAlign: 'right' }}>Price</th></tr></thead>
                      <tbody>
                        {players.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <span className="rs-player">
                                <PlayerPhoto src={p.imageUrl} name={p.name} size={30} />
                                <span className="truncate">{p.name}</span>
                                {p.overseas && <span className="tag-overseas">Overseas</span>}
                              </span>
                            </td>
                            <td className="muted">{p.role}</td>
                            <td className="num" style={{ textAlign: 'right', fontSize: 16 }}>{money(p.soldPrice)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {unsold?.length > 0 && (
        <section className="card" style={{ marginTop: 24 }}>
          <div className="card-head"><h2>Unsold players</h2><span className="muted small">{unsold.length}</span></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Player</th><th>Role</th><th>Country</th><th style={{ textAlign: 'right' }}>Base price</th></tr></thead>
              <tbody>
                {unsold.map((p) => (
                  <tr key={p.id}>
                    <td><span className="rs-player"><PlayerPhoto src={p.imageUrl} name={p.name} size={28} /><span className="truncate">{p.name}</span></span></td>
                    <td className="muted">{p.role}</td>
                    <td className="muted">{p.country}{p.overseas ? ' · Overseas' : ''}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{money(p.basePrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      </>)}
    </div>
  );
}
