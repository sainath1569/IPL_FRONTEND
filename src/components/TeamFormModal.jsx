import { useEffect, useState } from 'react';
import { api, fileUrl } from '../lib/api.js';
import { TEAM_COLORS, onColor } from '../lib/format.js';
import ImageUpload from './ImageUpload.jsx';
import { Alert, Button, Field, Modal, TeamMark } from './ui.jsx';

/**
 * mode "join": a user asks to join (POST /auctions/:id/teams), shows payment QR + takes a screenshot when there is a fee.
 * mode "direct": the organiser adds a team straight away (POST /auctions/:id/teams/direct).
 */
export default function TeamFormModal({ open, onClose, mode = 'join', auction, takenColors = [], onSaved }) {
  const [form, setForm] = useState({ name: '', shortName: '', color: '', phone: '', ownerEmail: '', logoFileId: null, paymentProofFileId: null });
  const [shortTouched, setShortTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
    if (form.name.trim().length < 2) e.name = 'Enter a team name.';
    if (!form.shortName.trim() || form.shortName.trim().length > 4) e.shortName = 'Use 1 to 4 letters, e.g. CSK.';
    if (mode === 'join' && form.phone.trim().length < 6) e.phone = 'Enter a phone number the organiser can call.';
    if (askOwner && form.ownerEmail && !/^\S+@\S+\.\S+$/.test(form.ownerEmail)) e.ownerEmail = 'Enter a valid email, or leave it empty.';
    if (mode === 'join' && fee > 0 && !form.paymentProofFileId) e.paymentProof = 'Upload a screenshot of your payment.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setError('');
    try {
      const body = { name: form.name.trim(), shortName: form.shortName.trim().toUpperCase(), color: form.color, phone: form.phone.trim(), logoFileId: form.logoFileId || undefined };
      const res = mode === 'join'
        ? await api.post(`/auctions/${auction.id}/teams`, { ...body, paymentProofFileId: form.paymentProofFileId || undefined })
        : await api.post(`/auctions/${auction.id}/teams/direct`, { ...body, ownerEmail: (askOwner && form.ownerEmail.trim()) || undefined });
      onSaved(res.team);
    } catch (err) {
      if (err.code === 'ORGANISER_CANNOT_JOIN') setErrors({ ownerEmail: 'This is your own email. Leave it empty: you can already run every team as the organiser.' });
      else setError(err.message);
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
        <div className="row" style={{ gap: 14, alignItems: 'flex-end' }}>
          <TeamMark team={preview} size={56} />
          <Field label="Team name" error={errors.name} className="grow">{(id) => <input id={id} className="input" value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus placeholder="Chennai Kings" />}</Field>
        </div>
        <div className="grid-2">
          <Field label="Short name" hint="Up to 4 letters." error={errors.shortName}>{(id) => <input id={id} className="input" maxLength={4} value={form.shortName} onChange={(e) => { setShortTouched(true); set('shortName', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); }} />}</Field>
          <Field label={mode === 'join' ? 'Phone' : 'Phone (optional)'} error={errors.phone}>{(id) => <input id={id} type="tel" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />}</Field>
        </div>
        <Field label="Team colour" hint="Colours already used by other teams are greyed out.">
          <div className="color-swatches" role="radiogroup" aria-label="Team colour">
            {TEAM_COLORS.map((c) => {
              const taken = takenColors.includes(c.toLowerCase());
              return <button key={c} type="button" className="swatch" style={{ background: c, color: onColor(c) }} aria-pressed={form.color === c} disabled={taken} onClick={() => set('color', c)} aria-label={`Colour ${c}${taken ? ' (taken)' : ''}`} />;
            })}
          </div>
        </Field>
        <Field label="Logo" hint="Optional. Square images look best.">
          <ImageUpload value={form.logoFileId} onChange={(v) => set('logoFileId', v)} maxSide={512} label="Upload logo" />
        </Field>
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
