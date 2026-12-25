import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { emitAck, getSocket } from './socket.js';
import { useAuth } from './auth.jsx';
import { money } from './format.js';

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

const initial = {
  auction: null,
  teams: [],
  lots: [],
  live: null,
  bids: [],
  online: { teamIds: [], viewers: 0 },
  offset: 0, // serverTime - Date.now()
  events: [], // newest last, capped
};

const mergeById = (list, changed) => {
  if (!changed?.length) return list;
  const map = new Map(changed.map((x) => [x.id, x]));
  const out = list.map((x) => (map.has(x.id) ? { ...x, ...map.get(x.id) } : x));
  const known = new Set(list.map((x) => x.id));
  changed.forEach((x) => { if (!known.has(x.id)) out.push(x); });
  return out;
};

let eventCounter = 0;

function reducer(state, action) {
  switch (action.type) {
    case 'snapshot': {
      const s = action.snapshot;
      return {
        ...state,
        auction: s.auction,
        teams: s.teams || [],
        lots: s.lots || [],
        live: s.live || null,
        bids: s.bids || [],
        online: s.online || state.online,
        offset: s.serverTime ? new Date(s.serverTime).getTime() - Date.now() : state.offset,
      };
    }
    case 'update': {
      const u = action.update;
      let bids = state.bids;
      if (u.bidsReset) bids = u.bids || [];
      else if (u.bids) bids = u.bids;
      if (u.bid && !bids.some((b) => b.id === u.bid.id)) bids = [u.bid, ...bids].slice(0, 30);
      const ev = u.event ? { ...u.event, _id: ++eventCounter, at: Date.now() } : null;
      return {
        ...state,
        live: u.live || state.live,
        lots: mergeById(state.lots, u.lots),
        teams: mergeById(state.teams, u.teams),
        auction: u.live && state.auction ? { ...state.auction, status: u.live.status || state.auction.status } : state.auction,
        bids,
        events: ev ? [...state.events, ev].slice(-20) : state.events,
      };
    }
    case 'presence':
      return { ...state, online: { teamIds: action.presence.teamIds || [], viewers: action.presence.viewers || 0 } };
    case 'auction':
      return { ...state, auction: { ...state.auction, ...action.auction } };
    case 'reset':
      return initial;
    default:
      return state;
  }
}

/* ------------------------------------------------------------------ */
/* Eligibility — mirrors the server's bid validation exactly           */
/* ------------------------------------------------------------------ */

export function remainingOf(team, rules) {
  if (team.remaining != null) return team.remaining;
  return (rules?.purse || 0) - (team.spent || 0);
}

/**
 * Can `team` place the next bid right now?
 * Returns { ok, code, reason, amount }. `reason` is worded for the team itself;
 * `orgReason` is worded for the organiser looking at that team.
 */
export function checkEligibility(team, { auction, live, lot, minBase }) {
  const amount = live?.nextBid ?? lot?.basePrice ?? null;
  const no = (code, reason, orgReason = reason) => ({ ok: false, code, reason, orgReason, amount });
  if (!auction || !team) return no('NO_TEAM', 'No team');
  if (auction.status === 'paused') return no('PAUSED', 'Auction paused');
  if (auction.status !== 'live') return no('NOT_LIVE', auction.status === 'completed' ? 'Auction finished' : 'Auction has not started');
  if (!live?.lotId || !lot || lot.status !== 'live') return no('NO_LOT', 'No player up for bidding');
  if (team.status !== 'approved') return no('NOT_APPROVED', 'Team not approved yet');
  if (live.bid?.teamId === team.id) return no('LEADING', 'You are the highest bidder', 'Already the highest bidder');
  const rules = auction.rules || {};
  const count = team.count || 0;
  if (count >= rules.squadMax) return no('SQUAD_FULL', 'Squad full');
  if (lot.overseas && (team.overseasCount || 0) >= rules.overseasMax) return no('OVERSEAS', 'Overseas limit reached');
  const remaining = remainingOf(team, rules);
  if (remaining - amount < 0) return no('PURSE', 'Purse too low');
  if (rules.enforceReserve) {
    const reserve = Math.max(0, (rules.squadMin || 0) - (count + 1)) * (minBase || 0);
    if (remaining - amount < reserve) return no('RESERVE', `Purse too low — must keep ${money(reserve)} for the rest of the squad`, `Purse too low (must keep ${money(reserve)})`);
  }
  return { ok: true, code: 'OK', reason: '', orgReason: '', amount };
}

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

export function useLiveAuction(auctionId) {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initial);
  const [connection, setConnection] = useState('connecting'); // connecting | connected | reconnecting | offline
  const [joinError, setJoinError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const seqRef = useRef(null);
  const joiningRef = useRef(false);

  const join = useCallback(async () => {
    if (!auctionId || joiningRef.current) return;
    joiningRef.current = true;
    try {
      const res = await emitAck('room:join', { auctionId });
      seqRef.current = res.snapshot?.live?.seq ?? null;
      dispatch({ type: 'snapshot', snapshot: res.snapshot });
      setJoinError(null);
      setLoaded(true);
    } catch (e) {
      if (e?.code !== 'TIMEOUT') setJoinError(e);
      else if (!getSocket().connected) setConnection('reconnecting');
    } finally {
      joiningRef.current = false;
    }
  }, [auctionId]);

  useEffect(() => {
    if (!auctionId) return undefined;
    dispatch({ type: 'reset' });
    setLoaded(false);
    setJoinError(null);
    seqRef.current = null;
    const socket = getSocket();
    const mine = (payload) => !payload?.auctionId || payload.auctionId === auctionId;

    const onConnect = () => { setConnection('connected'); join(); };
    const onDisconnect = () => setConnection(navigator.onLine ? 'reconnecting' : 'offline');
    const onConnectError = () => setConnection(navigator.onLine ? 'reconnecting' : 'offline');
    const onOffline = () => setConnection('offline');
    const onOnline = () => setConnection(socket.connected ? 'connected' : 'reconnecting');

    const onSnapshot = (snap) => {
      if (snap?.auction?.id && snap.auction.id !== auctionId) return;
      seqRef.current = snap?.live?.seq ?? null;
      dispatch({ type: 'snapshot', snapshot: snap });
      setLoaded(true);
    };
    const onUpdate = (u) => {
      if (u?.live?.auctionId && u.live.auctionId !== auctionId) return;
      const last = seqRef.current;
      if (typeof u.seq === 'number' && last != null) {
        if (u.seq <= last) return; // stale / duplicate
        if (u.seq !== last + 1) { join(); return; } // missed something: resync
      }
      if (typeof u.seq === 'number') seqRef.current = u.seq;
      dispatch({ type: 'update', update: u });
    };
    const onPresence = (p) => { if (mine(p)) dispatch({ type: 'presence', presence: p }); };
    const onAuction = ({ auction } = {}) => { if (auction && auction.id === auctionId) dispatch({ type: 'auction', auction }); };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('snapshot', onSnapshot);
    socket.on('live:update', onUpdate);
    socket.on('presence', onPresence);
    socket.on('auction:update', onAuction);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    if (socket.connected) { setConnection('connected'); join(); }
    else if (!socket.active) socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('snapshot', onSnapshot);
      socket.off('live:update', onUpdate);
      socket.off('presence', onPresence);
      socket.off('auction:update', onAuction);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      if (socket.connected) socket.emit('room:leave', { auctionId });
    };
    // user in deps: signing in/out replaces the socket, so we rebind to the new one.
  }, [auctionId, join, user?.id]);

  /* ---------------- actions ---------------- */
  const act = useCallback((event, extra = {}) => emitAck(event, { auctionId, ...extra }), [auctionId]);
  const actions = useMemo(() => ({
    bid: (lotId, amount) => act('bid', { lotId, amount }),
    start: () => act('org:start'),
    pause: () => act('org:pause'),
    resume: () => act('org:resume'),
    open: (lotId) => act('org:open', lotId ? { lotId } : {}),
    bidFor: (teamId, amount) => act('org:bidFor', { teamId, amount }),
    undoBid: () => act('org:undoBid'),
    sell: () => act('org:sell'),
    unsold: () => act('org:unsold'),
    undoResult: () => act('org:undoResult'),
    requeueUnsold: () => act('org:requeueUnsold'),
    end: () => act('org:end'),
    setPrice: (amount) => act('org:setPrice', { amount }),
    sellTo: (teamId) => act('org:sellTo', { teamId }),
    teamDone: () => act('team:done'),
    call: (teamId) => act('org:call', { teamId }),
    cancelCall: () => act('org:cancelCall'),
    editSale: (lotId, teamId, amount) => act('org:editSale', { lotId, teamId, amount }),
    skip: () => act('org:skip'),
    adjustPurse: (teamId, amount, note) => act('org:adjustPurse', { teamId, amount, note }),
    message: (text) => act('org:message', { text }),
    resync: join,
  }), [act, join]);

  /* ---------------- derived ---------------- */
  const derived = useMemo(() => {
    const { auction, teams, lots, live } = state;
    const teamById = new Map(teams.map((t) => [t.id, t]));
    const currentLot = live?.lotId ? lots.find((l) => l.id === live.lotId) || null : null;
    const leadingTeam = live?.bid?.teamId ? teamById.get(live.bid.teamId) || null : null;
    const minBase = lots.length ? Math.min(...lots.map((l) => l.basePrice || 0)) : 0;

    let myRole = 'viewer';
    let myTeam = null;
    if (user && auction) {
      if (auction.myRole === 'organiser' || auction.organiser?.id === user.id) myRole = 'organiser';
      myTeam = (auction.myTeamId && teamById.get(auction.myTeamId)) || teams.find((t) => t.ownerId === user.id) || null;
      if (myRole !== 'organiser' && myTeam) myRole = myTeam.status === 'approved' ? 'team' : 'pending';
    }

    const approvedTeams = teams.filter((t) => t.status === 'approved');
    const ctx = { auction, live, lot: currentLot, minBase };
    const eligibility = new Map(approvedTeams.map((t) => [t.id, checkEligibility(t, ctx)]));
    // In-room mode: the organiser sells at the price on screen, so check every team against that price.
    const isRoom = auction?.mode === 'room';
    const price = currentLot ? (live?.bid?.amount ?? currentLot.basePrice) : null;
    const priceCtx = { ...ctx, live: live ? { ...live, nextBid: price, bid: live.bid ? { ...live.bid, teamId: null } : null } : live };
    const roomEligibility = new Map(approvedTeams.map((t) => [t.id, checkEligibility(t, priceCtx)]));

    // Same order the server opens players in: round, then set, then position.
    const pending = lots.filter((l) => l.status === 'pending')
      .sort((x, y) => (x.round || 1) - (y.round || 1) || (x.setIndex || 0) - (y.setIndex || 0) || (x.order || 0) - (y.order || 0));
    const sold = lots.filter((l) => l.status === 'sold');
    const unsold = lots.filter((l) => l.status === 'unsold');
    const recentResults = lots
      .filter((l) => (l.status === 'sold' || l.status === 'unsold') && l.closedAt)
      .sort((a, b) => new Date(b.closedAt) - new Date(a.closedAt));
    const nextLot = pending.find((l) => l.id !== currentLot?.id) || null;
    const lotIndex = currentLot ? lots.findIndex((l) => l.id === currentLot.id) + 1 : 0;
    const squadOf = (teamId) => sold.filter((l) => l.soldTo === teamId).sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0));
    const lastResultLot = (live?.lastResult?.lotId && lots.find((l) => l.id === live.lastResult.lotId)) || recentResults[0] || null;
    // Normalised last result (falls back to the most recently closed lot when the server sends none).
    const lastResult = lastResultLot
      ? {
        lotId: lastResultLot.id,
        outcome: lastResultLot.status === 'sold' ? 'sold' : lastResultLot.status === 'unsold' ? 'unsold' : live?.lastResult?.outcome,
        teamId: lastResultLot.soldTo ?? live?.lastResult?.teamId ?? null,
        amount: lastResultLot.soldPrice ?? live?.lastResult?.amount ?? null,
      }
      : null;

    return {
      teamById, currentLot, leadingTeam, minBase, isRoom, price, roomEligibility, myRole, myTeam, approvedTeams, eligibility,
      myEligibility: myTeam && myTeam.status === 'approved' ? checkEligibility(myTeam, ctx) : null,
      pending, sold, unsold, recentResults, nextLot, lotIndex, squadOf, lastResultLot, lastResult,
      onlineTeamIds: new Set(state.online.teamIds || []),
    };
  }, [state, user]);

  return { ...state, ...derived, connection, joinError, loaded, actions };
}

/** Ticking clock corrected by the server offset. Ticks only while `active`. */
export function useServerNow(offset, active, interval = 200) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    setNow(Date.now() + offset);
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now() + offset), interval);
    return () => clearInterval(id);
  }, [offset, active, interval]);
  return now;
}

export const CALL_STAGES = ['Going once', 'Going twice', 'Sold'];

/** In-room call, stepped by the auctioneer: stage 0 = going once, 1 = going twice. No timer. */
export function useCall(live) {
  const st = live?.call?.stage;
  if (!st) return null;
  const stage = Math.min(1, st - 1);
  return { stage, label: CALL_STAGES[stage], done: false };
}
