import { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { fileUrl } from '../lib/api.js';
import { uploadImage } from '../lib/image.js';
import { Button } from './ui.jsx';

/** Picks, compresses and uploads an image. value = fileId | null. */
export default function ImageUpload({ value, onChange, maxSide = 1280, shape = 'square', hint, label = 'Upload image', disabled }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (file) => {
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      onChange(await uploadImage(file, maxSide));
    } catch (e) {
      setError(e.message || 'Upload failed. Try a smaller image.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  const url = fileUrl(value);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="img-up">
        <div className={`img-up-preview ${shape === 'wide' ? 'wide' : shape === 'tall' ? 'tall' : ''}`}>
          {url ? <img src={url} alt="" /> : <ImagePlus />}
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <Button size="sm" onClick={() => input.current?.click()} loading={busy} disabled={disabled}><Upload />{url ? 'Replace' : label}</Button>
          {url && !disabled && <Button size="sm" variant="ghost" onClick={() => onChange(null)}><Trash2 />Remove</Button>}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}
