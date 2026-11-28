import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/** Address with Google Places autocomplete. value = { address, lat, lng } | null */
export default function AddressInput({ value, onChange, placeholder = 'Начните вводить адрес' }) {
  const [text, setText] = useState(value?.address || '');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const session = useRef(Math.random().toString(36).slice(2));
  const timer = useRef();
  const picked = useRef(value?.address || '');

  useEffect(() => {
    setText(value?.address || '');
    picked.current = value?.address || '';
  }, [value?.address]);

  const onType = (t) => {
    setText(t);
    setError('');
    clearTimeout(timer.current);
    if (!t.trim()) {
      setItems([]);
      onChange(null);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        setItems(await api('POST', '/maps/autocomplete', { input: t, session: session.current }));
      } catch (e) {
        setError(e.message);
      }
    }, 300);
  };

  const pick = async (it) => {
    setItems([]);
    try {
      const p = await api('GET', `/maps/place/${encodeURIComponent(it.placeId)}?session=${session.current}`);
      session.current = Math.random().toString(36).slice(2);
      picked.current = p.address;
      setText(p.address);
      onChange(p);
    } catch (e) {
      setError(e.message);
    }
  };

  const unconfirmed = text.trim() && text !== picked.current;

  return (
    <div className="addr">
      <input value={text} onChange={(e) => onType(e.target.value)} placeholder={placeholder} autoComplete="off" />
      {items.length > 0 && (
        <ul className="addr-list">
          {items.map((it) => (
            <li key={it.placeId}><button type="button" onClick={() => pick(it)}>{it.text}</button></li>
          ))}
        </ul>
      )}
      {unconfirmed && !items.length && <span className="field-hint warn">Выберите адрес из подсказок</span>}
      {value?.lat != null && !unconfirmed && <span className="field-hint ok">📍 Адрес найден на карте</span>}
      {error && <span className="field-hint warn">{error}</span>}
    </div>
  );
}
