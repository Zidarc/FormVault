import { useEffect, useRef, useState } from 'react';
import { KEY_PAGES, PROVIDER_LABELS, builtinAvailable, testKey } from '@/lib/ai/providers';
import { updateSettings } from '@/lib/storage';
import type { ProviderId, Settings } from '@/lib/types';

/** One paste box, no Save button: the key is tested the moment it's pasted. */
export function KeySetup({ settings, big }: { settings: Settings; big?: boolean }) {
  const [provider, setProvider] = useState<ProviderId>(settings.provider);
  const [key, setKey] = useState(settings.keys[settings.provider] ?? '');
  const [state, setState] = useState<'idle' | 'testing' | 'ok' | 'err'>(settings.keys[settings.provider] ? 'ok' : 'idle');
  const [msg, setMsg] = useState('');
  const timer = useRef<number>(0);

  useEffect(() => {
    setKey(settings.keys[provider] ?? '');
    setState(settings.keys[provider] || provider === 'builtin' ? 'ok' : 'idle');
    setMsg('');
    // Switching back to a provider whose key is already saved makes it the active one straight away.
    if (provider !== settings.provider && settings.keys[provider]?.trim()) void updateSettings({ provider });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  const check = async (k: string, p = provider) => {
    setState('testing');
    const err = await testKey(p, k);
    if (err) {
      setState('err');
      setMsg(err);
      return;
    }
    setState('ok');
    setMsg('');
    await updateSettings({ provider: p, keys: { ...settings.keys, [p]: k.trim() } });
  };

  const onChange = (k: string) => {
    setKey(k);
    window.clearTimeout(timer.current);
    if (!k.trim()) return setState('idle');
    timer.current = window.setTimeout(() => check(k), 400);
  };

  const providers: ProviderId[] = ['groq', 'gemini', 'openrouter', 'anthropic', 'openai', 'xai', ...(builtinAvailable() ? (['builtin'] as const) : [])];
  const FREE = new Set<ProviderId>(['groq', 'gemini', 'openrouter', 'builtin']);

  return (
    <div className="stack">
      <label className="field">
        <span>AI provider</span>
        <select value={provider} onChange={(e) => setProvider(e.target.value as ProviderId)}>
          <optgroup label="Free">
            {providers.filter((p) => FREE.has(p)).map((p) => (
              <option key={p} value={p}>
                {p === 'groq' ? 'Groq — free, no card (recommended)' : p === 'builtin' ? 'On-device (Chrome built-in AI)' : PROVIDER_LABELS[p]}
              </option>
            ))}
          </optgroup>
          <optgroup label="Paid key">
            {providers.filter((p) => !FREE.has(p)).map((p) => (
              <option key={p} value={p}>{PROVIDER_LABELS[p]}</option>
            ))}
          </optgroup>
        </select>
      </label>

      {provider === 'builtin' ? (
        <div className="stack">
          <p className="sub">Runs on this computer — nothing leaves it. Needs a newer, stronger machine.</p>
          <button className="btn primary" onClick={() => check('', 'builtin')}>Use on-device AI</button>
        </div>
      ) : (
        <>
          <div className="row">
            <a className={`btn ${big ? 'big primary' : ''}`} href={KEY_PAGES[provider]} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
              {FREE.has(provider) ? 'Get my free key' : `Get a ${PROVIDER_LABELS[provider]} key`}
            </a>
          </div>
          {provider === 'groq' && (
            <ol className="sub" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Sign in (Google or GitHub works)</li>
              <li>Click <b>Create API Key</b>, give it any name</li>
              <li>Copy it (starts with <code>gsk_</code>) and paste it below</li>
            </ol>
          )}
          {provider === 'openrouter' && (
            <p className="sub">FormVault only uses OpenRouter's <b>free</b> models, so a key without credit works.</p>
          )}
          {provider === 'gemini' && (
            <ol className="sub" style={{ margin: 0, paddingLeft: 18 }}>
              <li>Sign in with Google</li>
              <li>Click <b>Create API key</b></li>
              <li>Click <b>Copy</b>, then paste it below</li>
            </ol>
          )}
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste your key here"
            value={key}
            onChange={(e) => onChange(e.target.value)}
            style={big ? { fontSize: 16, padding: 12 } : undefined}
          />
        </>
      )}
      {state === 'testing' && <p className="msg busy"><span className="spinner" /> Checking your key…</p>}
      {state === 'ok' && settings.provider === provider && <p className="msg ok">✓ Connected to {PROVIDER_LABELS[provider]}</p>}
      {state === 'err' && <p className="msg err">{msg}</p>}
      <p className="hint">Your key stays in this browser and is only sent to {provider === 'builtin' ? 'nobody' : PROVIDER_LABELS[provider].replace(/ \(.*/, '')}.</p>
    </div>
  );
}
