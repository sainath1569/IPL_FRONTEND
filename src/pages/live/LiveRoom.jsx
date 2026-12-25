import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, BookOpen, Eye, FileSpreadsheet, Keyboard, Link2, ListChecks, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Trophy, Wifi, WifiOff } from 'lucide-react';
import { downloadResultsExcel } from '../../lib/resultsExcel.js';
import { Button, EmptyState, Spinner, StatusBadge, notify, useConfirm } from '../../components/ui.jsx';
import { useLiveAuction } from '../../lib/live.js';
import { money, stepDown, stepFor } from '../../lib/format.js';
import Stage, { PlayerBrief } from './Stage.jsx';
import BidPanel from './BidPanel.jsx';
import OrganiserConsole, { LotPicker, RoomDesk, ShortcutsHelp } from './OrganiserConsole.jsx';
import TeamsList, { SquadModal } from './TeamsList.jsx';
import { EditSaleModal, ScreenMessage } from './OrgTools.jsx';
import OrganiserGuide from './OrganiserGuide.jsx';
import { BidFeed, LotsPanel, ResultsFeed } from './Feeds.jsx';
import '../../styles/app.css';
import '../../styles/live.css';

function useMediaQuery(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

const PRICE_MOVED = /PRICE|AMOUNT|MOVED|STALE|NEXT_BID|MISMATCH|OUTBID/i;

/** Fold a side column away, or open it again from its slim rail. Each screen remembers its own choice. */
function useFolds() {
  const read = () => { try { return JSON.parse(localStorage.getItem('lv.folds')) || {}; } catch { return {}; } };
  const [folds, setFolds] = useState(read);
  const toggle = (side) => setFolds((f) => {
    const next = { ...f, [side]: !f[side] };
    try { localStorage.setItem('lv.folds', JSON.stringify(next)); } catch { /* private mode */ }
    return next;
  });
  return [folds, toggle];
}

function FoldBtn({ side, onClick }) {
  const Icon = side === 'left' ? PanelLeftClose : PanelRightClose;
  return <button type="button" className="lv-fold" onClick={onClick} title="Hide this panel" aria-label="Hide this panel"><Icon /></button>;
}

function Rail({ side, label, onOpen }) {
  const Icon = side === 'left' ? PanelLeftOpen : PanelRightOpen;
  return (
    <aside className={`lv-col lv-rail is-${side}`}>
      <button type="button" className="lv-rail-btn" onClick={onOpen} title={`Show ${label.toLowerCase()}`} aria-label={`Show ${label.toLowerCase()}`}>
        <Icon /><span>{label}</span>
      </button>
    </aside>
  );
}

function SideTabs({ room, tabs, onOpenTeam, onOpenLot, onEditSale, onFold }) {
  const [tab, setTab] = useState(tabs[0]);
  const labels = { teams: 'Teams', bids: 'Bids', results: room.isRoom ? 'Sold history' : 'Results', players: 'Players' };
  const active = tabs.includes(tab) ? tab : tabs[0];
  return (
    <section className="lv-panel lv-sidetabs">
      <div className="tabs" role="tablist">
        {tabs.map((k) => (
          <button key={k} role="tab" className="tab" aria-selected={active === k} onClick={() => setTab(k)}>
            {labels[k]}
            {k === 'bids' && room.bids.length > 0 && room.currentLot && <span className="count">{room.bids.length}</span>}
          </button>
        ))}
        {onFold && <FoldBtn side="right" onClick={onFold} />}
      </div>
      <div className="lv-sidetabs-body">
        {active === 'teams' && <TeamsList room={room} onOpenTeam={onOpenTeam} />}
        {active === 'bids' && <BidFeed room={room} />}
        {active === 'results' && <ResultsFeed room={room} onEditSale={onEditSale} />}
        {active === 'players' && <LotsPanel room={room} onOpenLot={onOpenLot} />}
      </div>
    </section>
  );
}

export default function LiveRoom() {
  const { id } = useParams();
  const room = useLiveAuction(id);
  const { auction, live, currentLot, myRole, myTeam, myEligibility, approvedTeams, eligibility, actions, connection, loaded, joinError, online } = room;
  const isOrganiser = myRole === 'organiser';
  const isTeam = !!myTeam && myTeam.status === 'approved';
  const isMobile = useMediaQuery('(max-width: 760px)');
  const isMidOnline = useMediaQuery('(max-width: 1180px)');
  const isMidRoom = useMediaQuery('(max-width: 1440px)');
  const [folds, toggleFold] = useFolds();

  const [busy, setBusy] = useState(null);
  const [bidPending, setBidPending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [squadTeam, setSquadTeam] = useState(null);
  const [editLot, setEditLot] = useState(null);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    if (auction?.name) document.title = `${auction.name} · Live auction`;
  }, [auction?.name]);

  const run = useCallback(async (key, fn) => {
    setBusy(key);
    try { await fn(); } catch (e) { notify.error(e?.message || 'That didn’t work. Try again.'); } finally { setBusy(null); }
  }, []);

  const placeBid = useCallback(async () => {
    if (!isTeam || bidPending || !myEligibility?.ok || !currentLot) return;
    setBidPending(true);
    try {
      await actions.bid(currentLot.id, myEligibility.amount);
    } catch (e) {
      if (PRICE_MOVED.test(e?.code || '')) notify.info('Another team bid first. Check the new price and bid again.');
      else notify.error(e?.message || 'Your bid didn’t go through.');
    } finally {
      setBidPending(false);
    }
  }, [isTeam, bidPending, myEligibility, currentLot, actions]);

  const openLot = useCallback((lotId) => {
    setPickerOpen(false);
    run('open', () => actions.open(lotId));
  }, [actions, run]);

  // Keyboard shortcuts read the latest values through a ref so the listener is bound once.
  const keyState = useRef({});
  keyState.current = { placeBid, isOrganiser, isTeam, auction, live, currentLot, approvedTeams, eligibility, actions, run, busy };
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('.modal-backdrop')) return;
      const s = keyState.current;
      const k = e.key.toLowerCase();
      if (e.key === '?') { setHelpOpen(true); return; }
      if (s.isTeam && s.auction?.mode !== 'room' && (e.key === ' ' || k === 'b')) {
        if (e.key === ' ' && t?.closest?.('button, a')) return; // a focused control handles its own Space
        e.preventDefault();
        s.placeBid();
        return;
      }
      if (!s.isOrganiser || !s.auction || s.busy) return;
      const isLive = s.auction.status === 'live';
      if (s.auction.mode === 'room') {
        const price = s.live?.bid?.amount ?? s.currentLot?.basePrice;
        const inc = s.auction.rules?.increments;
        if (k === 'n' && isLive && !s.currentLot) s.run('open', () => s.actions.open());
        else if (k === 'u' && s.currentLot) s.run('unsold', s.actions.unsold);
        else if ((e.key === '+' || e.key === '=' || e.key === 'ArrowUp') && s.currentLot && isLive) { e.preventDefault(); s.run('price', () => s.actions.setPrice(price + stepFor(price, inc))); }
        else if ((e.key === '-' || e.key === 'ArrowDown') && s.currentLot && isLive && price > s.currentLot.basePrice) { e.preventDefault(); s.run('price', () => s.actions.setPrice(stepDown(price, s.currentLot.basePrice, inc))); }
        return;
      }
      if (k === 'n' && isLive && !s.currentLot) s.run('open', () => s.actions.open());
      else if (k === 's' && s.currentLot && s.live?.bid) s.run('sell', s.actions.sell);
      else if (k === 'u' && s.currentLot) s.run('unsold', s.actions.unsold);
      else if (k === 'z' && s.live?.bid) s.run('undoBid', s.actions.undoBid);
      else if (/^[1-9]$/.test(k) && s.currentLot) {
        const team = s.approvedTeams[Number(k) - 1];
        const el = team && s.eligibility.get(team.id);
        if (el?.ok) s.run('bidFor:' + team.id, () => s.actions.bidFor(team.id, el.amount));
        else if (team) notify.info(`${team.name}: ${el?.orgReason || 'can’t bid now'}`);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const copyLink = async () => {
    const url = `${window.location.origin}/live/${id}`;
    try { await navigator.clipboard.writeText(url); notify.success('Watch link copied'); } catch { notify.info(url); }
  };

  if (joinError) {
    return (
      <div className="lv-root lv-center">
        <EmptyState icon={WifiOff} title="This auction couldn’t be opened" action={<Link className="btn btn-primary" to="/discover">Browse auctions</Link>}>
          {joinError.message || 'It may have been deleted, or the link is wrong.'}
        </EmptyState>
      </div>
    );
  }
  if (!loaded || !auction) {
    return (
      <div className="lv-root lv-center">
        <Spinner size={28} />
        <p className="muted small" style={{ marginTop: 12 }}>{connection === 'connected' ? 'Joining the auction room…' : 'Connecting…'}</p>
      </div>
    );
  }

  const isMid = room.isRoom ? isMidRoom : isMidOnline;
  const roleChip = isOrganiser ? 'Organiser' : isTeam ? (isMobile ? myTeam.shortName || myTeam.name : `Team: ${myTeam.name}`) : myRole === 'pending' ? 'Team pending approval' : 'Viewer';
  const connLabel = connection === 'connected' ? 'Connected' : connection === 'offline' ? 'Offline' : 'Reconnecting';

  const consolePanel = isOrganiser && (
    <OrganiserConsole room={room} busy={busy} run={run} onPickLot={() => setPickerOpen(true)} confirm={confirm} />
  );
  const bidPanel = isTeam && !room.isRoom && <BidPanel room={room} pending={bidPending} onBid={placeBid} />;
  // The online organiser's console lives in the right column, so that column never folds.
  const deskLayout = isOrganiser && room.isRoom;
  const canFoldRight = deskLayout || !consolePanel;
  const foldCls = `${folds.left && (deskLayout || !isMid) ? 'hide-left' : ''} ${folds.right && canFoldRight ? 'hide-right' : ''}`;

  return (
    <div className={`lv-root ${isTeam && !room.isRoom ? 'has-bidpanel' : ''} ${room.isRoom ? 'is-room' : ''} ${room.isRoom && !isOrganiser ? 'is-projector' : ''}`}>
      <header className="lv-top">
        <Link to={`/auctions/${auction.id}`} className="btn btn-ghost icon-btn" aria-label="Back to auction"><ArrowLeft /></Link>
        <div className="lv-top-title">
          <h1 className="truncate">{auction.name}</h1>
          <StatusBadge status={auction.status} />
        </div>
        <div className="lv-top-meta">
          <span className={`lv-conn is-${connection}`} title={connLabel}>{connection === 'connected' ? <Wifi /> : <WifiOff />}<span className="lv-hide-sm">{connLabel}</span></span>
          <span className="lv-viewers" title="People watching"><Eye /> {online.viewers || 0}</span>
          <span className={`lv-role ${isOrganiser ? 'is-org' : isTeam ? 'is-team' : ''}`}>{roleChip}</span>
          <Link className="btn btn-ghost btn-sm lv-hide-sm" to={`/auctions/${auction.id}/results`}><Trophy /> Results</Link>
          {isOrganiser && (
            <Button variant="ghost" size="sm" className="lv-hide-sm" loading={busy === 'export'} onClick={() => run('export', () => downloadResultsExcel(auction.id))} title="Download results as Excel">
              <FileSpreadsheet /> Export Excel
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={copyLink} title="Copy watch link"><Link2 /><span className="lv-hide-sm">Copy watch link</span></Button>
          {isOrganiser && <Button variant="ghost" size="sm" className="lv-hide-sm" onClick={() => setHelpOpen(true)} title="What every control does (?)"><BookOpen /> Guide</Button>}
          {isTeam && !room.isRoom && <Button variant="ghost" size="sm" className="lv-hide-sm" onClick={() => setHelpOpen(true)} title="Keyboard shortcuts"><Keyboard /></Button>}
        </div>
      </header>
      <ScreenMessage text={live?.message} />
      {connection !== 'connected' && (
        <div className={`lv-banner ${connection === 'offline' ? 'is-offline' : ''}`} role="status">
          {connection === 'offline' ? 'You’re offline. The room will catch up when you reconnect.' : 'Reconnecting to the auction room…'}
        </div>
      )}

      {isOrganiser && room.isRoom && !isMobile ? (
        <div className={`lv-grid lv-grid-desk ${foldCls}`}>
          {folds.left ? <Rail side="left" label="Player" onOpen={() => toggleFold('left')} /> : (
            <aside className="lv-col lv-col-brief"><FoldBtn side="left" onClick={() => toggleFold('left')} /><PlayerBrief room={room} /></aside>
          )}
          <main className="lv-col lv-col-desk">
            <RoomDesk room={room} busy={busy} run={run} onPickLot={() => setPickerOpen(true)} confirm={confirm} />
          </main>
          {folds.right ? <Rail side="right" label="Sold history" onOpen={() => toggleFold('right')} /> : (
            <aside className="lv-col lv-col-side">
              <SideTabs room={room} tabs={['results', 'teams', 'players']} onOpenTeam={setSquadTeam} onOpenLot={openLot} onEditSale={isOrganiser ? setEditLot : undefined} onFold={() => toggleFold('right')} />
            </aside>
          )}
        </div>
      ) : isMobile ? (
        <div className="lv-mobile">
          <Stage room={room} />
          {consolePanel}
          <SideTabs room={room} tabs={room.isRoom ? ['results', 'teams', 'players'] : ['bids', 'teams', 'results', 'players']} onOpenTeam={setSquadTeam} onOpenLot={openLot} onEditSale={isOrganiser ? setEditLot : undefined} />
          {bidPanel}
        </div>
      ) : (
        <div className={`lv-grid ${foldCls}`}>
          {folds.left && !isMid ? <Rail side="left" label="Teams" onOpen={() => toggleFold('left')} /> : (
            <aside className="lv-col lv-col-teams" aria-label="Teams">
              <section className="lv-panel">
                <div className="lv-panel-head">
                  <h3>Teams</h3>
                  <span className="muted small">purse {money(auction.rules?.purse)}</span>
                  <FoldBtn side="left" onClick={() => toggleFold('left')} />
                </div>
                <TeamsList room={room} onOpenTeam={setSquadTeam} />
              </section>
            </aside>
          )}
          <main className="lv-col lv-col-stage">
            <Stage room={room} />
            {bidPanel}
          </main>
          {folds.right && !consolePanel ? <Rail side="right" label={room.isRoom ? 'Sold history' : 'Results'} onOpen={() => toggleFold('right')} /> : (
            <aside className="lv-col lv-col-side">
              {consolePanel}
              <SideTabs room={room} tabs={room.isRoom ? (isMid ? ['results', 'teams', 'players'] : ['results', 'players']) : isMid ? ['bids', 'teams', 'results', 'players'] : ['bids', 'results', 'players']} onOpenTeam={setSquadTeam} onOpenLot={openLot} onEditSale={isOrganiser ? setEditLot : undefined} onFold={consolePanel ? undefined : () => toggleFold('right')} />
            </aside>
          )}
        </div>
      )}

      {!isOrganiser && !isTeam && !room.isRoom && auction.status !== 'completed' && (
        <p className="lv-viewer-note"><ListChecks /> You’re watching. {room.isRoom ? 'The auctioneer runs the bidding in the room.' : myRole === 'pending' ? 'Your team can bid once the organiser approves it.' : 'Only approved teams can bid.'}</p>
      )}

      <LotPicker open={pickerOpen} onClose={() => setPickerOpen(false)} room={room} onPick={openLot} />
      {isOrganiser
        ? <OrganiserGuide open={helpOpen} onClose={() => setHelpOpen(false)} isRoom={room.isRoom} />
        : <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} isOrganiser={isOrganiser} isTeam={isTeam} isRoom={room.isRoom} />}
      <SquadModal team={squadTeam ? room.teamById.get(squadTeam.id) || squadTeam : null} room={room} onClose={() => setSquadTeam(null)} />
      <EditSaleModal lot={editLot ? room.lots.find((l) => l.id === editLot.id) || editLot : null} onClose={() => setEditLot(null)} room={room} run={run} />
      {confirmDialog}
    </div>
  );
}
