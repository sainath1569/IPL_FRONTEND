import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';

const LEN = 6;

/** Scoreboard-style 6-character join code. Submitting opens /a/CODE. */
export default function CodeInput({ size, label = 'Join', autoFocus }) {
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(false);
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    if (code.length === LEN) navigate(`/a/${code}`);
  };
  return (
    <form className={`code-input ${size === 'sm' ? 'sm' : ''}`} onSubmit={submit}>
      <div className="code-cells">
        {Array.from({ length: LEN }, (_, i) => (
          <span key={i} className={`code-cell ${code[i] ? 'filled' : ''} ${focused && i === Math.min(code.length, LEN - 1) ? 'active' : ''}`}>{code[i] || ''}</span>
        ))}
        <input
          aria-label="Auction code"
          value={code}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={LEN}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LEN))}
        />
      </div>
      <button className="btn btn-primary" type="submit" disabled={code.length !== LEN} aria-label="Open auction">
        {label}<ArrowRight />
      </button>
    </form>
  );
}
