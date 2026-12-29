import { useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { api, fileUrl } from '../lib/api.js';
import { IPL_TEAMS } from '../lib/iplTeams.js';
import { TEAM_COLORS, onColor } from '../lib/format.js';
import ImageUpload from './ImageUpload.jsx';
import { Alert, Button, Field, Modal, Spinner, TeamMark } from './ui.jsx';

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const OWN = 'own';

/** Teams to choose from when joining: the organiser's free teams first, then the IPL teams. */
function joinChoices({ open, taken, placesLeft }) {
  const ready = open.map((t) => ({ ...t, key: t.id, teamId: t.id, free: true }));
  const ipl = IPL_TEAMS.filter((t) => !open.some((o) => same(o.name, t.name))).map((t) => {
    const used = taken.some((n) => same(n, t.name));
    return { ...t, key: t.shortName, logoUrl: `/teams/${t.shortName.toLowerCase()}.png`, free: !used && placesLeft > 0, note: used ? 'Taken' : 'No places left' };
  });
  return [...ready, ...ipl];
}

/**
 * mode "join": a user picks a free team or creates one, and asks to join (POST /auctions/:id/teams), shows payment QR + takes a screenshot when there is a fee.
 * mode "direct": the organiser adds a team straight away (POST /auctions/:id/teams/direct).
 */
export default function TeamFormModal({ open, onClose, mode = 'join', auction, takenColors = [], onSaved }) {
  const [form, setForm] = useState({ name: '', shortName: '', color: '', phone: '', ownerEmail: '', logoFileId: null, paymentProofFileId: null });
  const [shortTouched, setShortTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState(null);
  const [choice, setChoice] = useState(null); // key of a listed team, or OWN
  const join = mode === 'join';
  const choices = options ? joinChoices(options) : [];
  const picked = choices.find((c) => c.key === choice && c.free);
  const showForm = !join || choice === OWN;
  const usedColors = join ? options?.takenColors || [] : takenColors;
  const loadOptions = () => api.get(`/auctions/${auction.id}/join-options`).then(setOptions).catch((err) => setError(err.message));
  const fee = Number(auction?.entryFee || 0);
  const roomMode = auction?.mode === 'room';
  const askOwner = mode === 'direct' && !roomMode;

  useEffect(() => {
    if (!open) return;
    const free = TEAM_COLORS.find((c) => !takenColors.includes(c.toLowerCase())) || TEAM_COLORS[0];
    setForm({ name: '', shortName: '', color: free, phone: '', ownerEmail: '', logoFileId: null, paymentProofFileId: null });
    setShortTouched(false);
    setErrors({});
    setError('');
    setChoice(null);
    setOptions(null);
    if (join) loadOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (k, v) => setForm((f) => {
    const next = { ...f, [k]: v };
    if (k === 'name' && !shortTouched) {
      const words = v.trim().split(/\s+/).filter(Boolean);
      next.shortName = (words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] || '').slice(0, 3)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    }
    return next;
  });

  const submit = async () => {
    const e = {};
    if (join && !picked && choice !== OWN) e.choice = 'Pick a team, or create your own.';
    if (showForm && form.name.trim().length < 2) e.name = 'Enter a team name.';
    if (join && showForm && options && [...options.taken, ...options.open.map((o) => o.name)].some((n) => same(n, form.name))) e.name = 'That name is already in this auction. Choose another.';
    if (showForm && (!form.shortName.trim() || form.shortName.trim().length > 4)) e.shortName = 'Use 1 to 4 letters, e.g. CSK.';
    if (mode === 'join' && form.phone.trim().length < 6) e.phone = 'Enter a phone number the organiser can call.';
    if (askOwner && form.ownerEmail && !/^\S+@\S+\.\S+$/.test(form.ownerEmail)) e.ownerEmail = 'Enter a valid email, or leave it empty.';
    if (mode === 'join' && fee > 0 && !form.paymentProofFileId) e.paymentProof = 'Upload a screenshot of your payment.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setError('');
    try {
      const phone = form.phone.trim();
      const body = picked?.teamId ? { teamId: picked.teamId, phone }
        : picked ? { name: picked.name, shortName: picked.shortName, color: picked.color, logoUrl: picked.logoUrl, phone }
        : { name: form.name.trim(), shortName: form.shortName.trim().toUpperCase(), color: form.color, phone: form.phone.trim(), logoFileId: form.logoFileId || undefined };
      const res = mode === 'join'
        ? await api.post(`/auctions/${auction.id}/teams`, { ...body, paymentProofFileId: form.paymentProofFileId || undefined })
        : await api.post(`/auctions/${auction.id}/teams/direct`, { ...body, ownerEmail: (askOwner && form.ownerEmail.trim()) || undefined });
      onSaved(res.team);
    } catch (err) {
      if (err.code === 'ORGANISER_CANNOT_JOIN') setErrors({ ownerEmail: 'This is your own email. Leave it empty: you can already run every team as the organiser.' });
      else setError(err.message);
      if (['TEAM_TAKEN', 'TEAM_NAME_TAKEN', 'AUCTION_FULL'].includes(err.code) && join) { setChoice(null); loadOptions(); } // someone was faster: show what is left
    } finally {
      setBusy(false);
    }
  };

  const preview = { name: form.name || 'Team', shortName: form.shortName, color: form.color, logoFileId: form.logoFileId };
  const qr = fileUrl(auction?.paymentQrFileId);

  return (
    <Modal open={open} onClose={onClose} title={mode === 'join' ? `Join ${auction?.name || 'auction'}` : 'Add a team'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={submit}>{mode === 'join' ? 'Send request' : 'Add team'}</Button></>}>
      <div className="stack">
        <Alert>{error}</Alert>
        {mode === 'join' && <p className="help">The organiser checks your request before the auction. You will see the status on this page.</p>}
        {join && !options && !error && <div className="loading-block"><Spinner /></div>}
        {join && options && (
          <div className="stack" style={{ gap: 10 }}>
            <div className="row-between"><strong>Choose your team</strong><span className="small muted">{options.placesLeft + options.open.length} place{options.placesLeft + options.open.length === 1 ? '' : 's'} left</span></div>
            <div className="ipl-pick join-pick" role="radiogroup" aria-label="Choose your team">
              {choices.map((t) => (
                <button key={t.key} type="button" role="radio" aria-checked={choice === t.key} disabled={!t.free} className={`ipl-team is-choice ${choice === t.key ? 'is-on' : ''}`} onClick={() => setChoice(t.key)}>
                  <TeamMark team={t} size={36} />
                  <span className="ipl-team-name"><strong>{t.shortName || t.name}</strong><small>{t.free ? t.name : t.note}</small></span>
                  {t.free && <span className="ipl-team-tick">{choice === t.key && <Check size={14} />}</span>}
                </button>
              ))}
              <button type="button" role="radio" aria-checked={choice === OWN} disabled={options.placesLeft < 1} className={`ipl-team is-choice ${choice === OWN ? 'is-on' : ''}`} onClick={() => setChoice(OWN)}>
                <span className="avatar" style={{ width: 36, height: 36 }}><Plus size={18} /></span>
                <span className="ipl-team-name"><strong>Create your own</strong><small>{options.placesLeft < 1 ? 'No places left' : 'Your name, colour and logo'}</small></span>
                {options.placesLeft > 0 && <span className="ipl-team-tick">{choice === OWN && <Check size={14} />}</span>}
              </button>
            </div>
            {errors.choice && <Alert>{errors.choice}</Alert>}
          </div>
        )}
        {showForm && <div className="row" style={{ gap: 14, alignItems: 'flex-end' }}>
          <TeamMark team={preview} size={56} />
          <Field label="Team name" error={errors.name} className="grow">{(id) => <input id={id} className="input" value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus placeholder="Chennai Kings" />}</Field>
        </div>}
        <div className={showForm ? 'grid-2' : ''}>
          {showForm && <Field label="Short name" hint="Up to 4 letters." error={errors.shortName}>{(id) => <input id={id} className="input" maxLength={4} value={form.shortName} onChange={(e) => { setShortTouched(true); set('shortName', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); }} />}</Field>}
          <Field label={mode === 'join' ? 'Phone' : 'Phone (optional)'} error={errors.phone}>{(id) => <input id={id} type="tel" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />}</Field>
        </div>
        {showForm && <><Field label="Team colour" hint="Colours already used by other teams are greyed out.">
          <div className="color-swatches" role="radiogroup" aria-label="Team colour">
            {TEAM_COLORS.map((c) => {
              const taken = usedColors.includes(c.toLowerCase());
              return <button key={c} type="button" className="swatch" style={{ background: c, color: onColor(c) }} aria-pressed={form.color === c} disabled={taken} onClick={() => set('color', c)} aria-label={`Colour ${c}${taken ? ' (taken)' : ''}`} />;
            })}
          </div>
        </Field>
        <Field label="Logo" hint="Optional. Square images look best.">
          <ImageUpload value={form.logoFileId} onChange={(v) => set('logoFileId', v)} maxSide={512} label="Upload logo" />
        </Field></>}
        {askOwner && (
          <Field label="Owner email (optional)" hint="If this person has or creates an account with this email, they can bid for the team from their phone. Leave empty to bid for them yourself." error={errors.ownerEmail}>
            {(id) => <input id={id} type="email" className="input" value={form.ownerEmail} onChange={(e) => set('ownerEmail', e.target.value)} />}
          </Field>
        )}
        {mode === 'join' && fee > 0 && (
          <>
            <div className="qr-box">
              {qr ? <img src={qr} alt="Payment QR code" /> : null}
              <div className="stack" style={{ gap: 4 }}>
                <strong>Entry fee: ₹{fee.toLocaleString('en-IN')}</strong>
                <span className="small muted">{qr ? 'Scan the code to pay, then upload a screenshot of the payment.' : `Pay the organiser${auction?.contactPhone ? ` (${auction.contactPhone})` : ''}, then upload a screenshot of the payment.`}</span>
              </div>
            </div>
            <Field label="Payment screenshot" error={errors.paymentProof}>
              <ImageUpload value={form.paymentProofFileId} onChange={(v) => set('paymentProofFileId', v)} maxSide={1400} shape="tall" label="Upload screenshot" />
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}
