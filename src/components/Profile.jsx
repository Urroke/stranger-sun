import React, { useState } from 'react';
import { api } from '../api.js';
import AddressInput from './AddressInput.jsx';
import { Field, ErrorText, useAction } from './ui.jsx';

export default function Profile({ user, onSaved, onLogout }) {
  const [f, setF] = useState({
    name: user.name || '', telegram: user.telegram || '', description: user.description || '', password: '',
  });
  const [addr, setAddr] = useState(user.lat != null ? { address: user.address, lat: user.lat, lng: user.lng } : null);
  const [msg, setMsg] = useState('');
  const { busy, error, run } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const body = { ...f, address: addr?.address || null, lat: addr?.lat ?? null, lng: addr?.lng ?? null };
      if (!body.password) delete body.password;
      onSaved(await api('PUT', '/me', body));
      setF({ ...f, password: '' });
      setMsg('Сохранено');
      setTimeout(() => setMsg(''), 2000);
    });
  };

  return (
    <div className="page">
      <h2>Профиль</h2>
      <form className="card form" onSubmit={save}>
        <div className="small muted">Логин: <b>{user.login}</b></div>
        <Field label="Имя"><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Адрес" hint="Куда приезжать на занятия"><AddressInput value={addr} onChange={setAddr} /></Field>
        <Field label="Telegram"><input value={f.telegram} onChange={set('telegram')} placeholder="@username" /></Field>
        <Field label="О себе"><textarea rows={3} value={f.description} onChange={set('description')} /></Field>
        <Field label="Новый пароль" hint="Оставьте пустым, чтобы не менять"><input value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
        <ErrorText error={error} />
        {msg && <div className="ok-msg">{msg}</div>}
        <button className="btn primary" disabled={busy}>Сохранить</button>
      </form>
      <button className="btn ghost" onClick={onLogout}>Выйти</button>
    </div>
  );
}
