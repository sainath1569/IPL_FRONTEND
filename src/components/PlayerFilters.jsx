import { useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDebounced, useFetch } from '../lib/useFetch.js';
import { ROLES } from '../lib/format.js';

export const EMPTY_FILTERS = { q: '', role: '', country: '', overseas: '' };

/** Shared list state for the player library: scope, filters, page → server query. */
export function usePlayerQuery({ scope = 'all', limit = 50 } = {}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const q = useDebounced(filters.q.trim(), 300);
  const params = new URLSearchParams({ scope, page: String(page), limit: String(limit) });
  if (q) params.set('q', q);
  if (filters.role) params.set('role', filters.role);
  if (filters.country) params.set('country', filters.country);
  if (filters.overseas) params.set('overseas', filters.overseas);
  const qs = params.toString();
  const result = useFetch((signal) => api.get(`/players?${qs}`, { signal }), [qs]);
  const update = (patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  return { ...result, filters, update, page, setPage, limit, query: qs };
}

export function useCountries() {
  const { data } = useFetch((signal) => api.get('/players/countries', { signal }), []);
  return data?.items || [];
}

export default function PlayerFilters({ filters, update, countries }) {
  return (
    <div className="filters">
      <div className="input-affix">
        <span className="affix"><Search /></span>
        <input className="input" placeholder="Search players" value={filters.q} onChange={(e) => update({ q: e.target.value })} aria-label="Search players" />
      </div>
      <select className="select" value={filters.role} onChange={(e) => update({ role: e.target.value })} aria-label="Role">
        <option value="">All roles</option>
        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <select className="select" value={filters.country} onChange={(e) => update({ country: e.target.value })} aria-label="Country">
        <option value="">All countries</option>
        {countries.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <select className="select" value={filters.overseas} onChange={(e) => update({ overseas: e.target.value })} aria-label="Overseas">
        <option value="">Indian and overseas</option>
        <option value="false">Indian only</option>
        <option value="true">Overseas only</option>
      </select>
    </div>
  );
}

export function Pager({ page, limit, total, setPage }) {
  const pages = Math.max(1, Math.ceil((total || 0) / limit));
  if (!total) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="pager">
      <span>{from}–{to} of {total}</span>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="small">Page {page} of {pages}</span>
        <button className="btn btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
