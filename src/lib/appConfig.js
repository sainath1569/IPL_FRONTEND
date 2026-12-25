import { useEffect, useState } from 'react';
import { api } from './api.js';

// Server feature switches (GET /api/config), fetched once per page load.
let cached = null;
let pending = null;
const load = () => {
  if (cached) return Promise.resolve(cached);
  pending ||= api.get('/config').then((c) => (cached = c)).catch(() => ({ payments: true }));
  return pending;
};

/** true while unknown, so payment fields don't flash away and back on servers that keep payments on. */
export function usePaymentsEnabled() {
  const [on, setOn] = useState(cached ? cached.payments !== false : true);
  useEffect(() => {
    let alive = true;
    load().then((c) => alive && setOn(c.payments !== false));
    return () => { alive = false; };
  }, []);
  return on;
}
