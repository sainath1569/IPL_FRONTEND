// PostHog product analytics. Loaded after the app so it never slows the first screen, and never breaks the app if blocked.
const KEY = 'phc_kzHdPDemRvLYjteSZT5T5bbuSGhZHqHddf3n9MrT4A4q'; // write-only project token, safe in public code
const HOST = 'https://us.i.posthog.com';

const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const enabled = !isLocal || import.meta.env.VITE_ANALYTICS === '1'; // local work stays out of the real numbers

/** Password-reset links carry a secret token in the URL: remove it from everything that is sent. */
function scrub(value) {
  if (typeof value === 'string') return value.replace(/((?:[?&]|%3F|%26)token(?:=|%3D))[^&#"\s]+/gi, '$1hidden');
  if (Array.isArray(value)) return value.map(scrub);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)]));
  }
  return value;
}

const client = enabled
  ? import('posthog-js').then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: HOST,
      defaults: '2025-05-24', // page views on every route change
      person_profiles: 'identified_only',
      session_recording: { maskAllInputs: true }, // records screens; whatever people type stays hidden
      before_send: (event) => (event ? scrub(event) : event),
    });
    return posthog;
  }).catch(() => null)
  : Promise.resolve(null);

const run = (fn) => { client.then((ph) => { if (ph) fn(ph); }).catch(() => {}); };

export const track = (event, props) => run((ph) => ph.capture(event, props));
export const identifyUser = (user) => run((ph) => ph.identify(user.id, { email: user.email, name: user.name }));
export const forgetUser = () => run((ph) => ph.reset());

const API_EVENTS = [
  [/^POST \/auth\/signup$/, () => ['user_signed_up']],
  [/^POST \/auth\/signin$/, () => ['user_signed_in']],
  [/^POST \/auctions$/, (_, d) => ['auction_created', { auction_id: d?.auction?.id, mode: d?.auction?.mode }]],
  [/^POST \/auctions\/([^/]+)\/publish$/, (m) => ['auction_published', { auction_id: m[1] }]],
  [/^POST \/auctions\/([^/]+)\/teams$/, (m) => ['team_join_requested', { auction_id: m[1] }]],
  [/^POST \/auctions\/([^/]+)\/teams\/[^/]+\/approve$/, (m) => ['team_approved', { auction_id: m[1] }]],
];

/** Called after every successful API request. */
export function trackApi(method, path, data) {
  if (method === 'GET') return;
  for (const [pattern, build] of API_EVENTS) {
    const match = `${method} ${path}`.match(pattern);
    if (match) { track(...build(match, data)); return; }
  }
}

const LIVE_EVENTS = {
  'room:join': 'live_room_joined',
  'org:start': 'auction_started',
  'org:end': 'auction_ended',
  bid: 'bid_placed', // a team owner bids on their own screen
  'org:bidFor': 'bid_recorded', // the organiser enters a bid called out in the room
};
const joinedRooms = new Set();

/** Called after every live-room action the server accepted. */
export function trackLive(event, payload = {}) {
  const name = LIVE_EVENTS[event];
  if (!name) return;
  if (event === 'room:join') { // also sent on every reconnect: count a room once per page load
    if (joinedRooms.has(payload.auctionId)) return;
    joinedRooms.add(payload.auctionId);
  }
  track(name, { auction_id: payload.auctionId, ...(payload.amount != null && { amount_lakhs: payload.amount }) });
}
