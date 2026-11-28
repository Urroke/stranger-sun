import React, { useState } from 'react';
import { api } from '../api.js';
import AddressInput from './AddressInput.jsx';
import { Field, ErrorText, useAction } from './ui.jsx';

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ login: '', password: '', name: '', telegram: '', description: '' });
  const [addr, setAddr] = useState(null);
  const { busy, error, run, setError } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const r = mode === 'login'
        ? await api('POST', '/auth/login', { login: f.login, password: f.password })
        : await api('POST', '/auth/register', { ...f, ...(addr || {}) });
      onLogin(r);
    });
  };

  return (
    <div className="login-wrap">
      <form className="card login" onSubmit={submit}>
        <h1>☀️ Stranger Sun</h1>
        <div className="seg">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setError(''); }}>Вход</button>
          <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setError(''); }}>Регистрация</button>
        </div>
        <Field label="Логин"><input value={f.login} onChange={set('login')} autoCapitalize="none" autoComplete="username" required /></Field>
        <Field label="Пароль">
          <input type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
        </Field>
        {mode === 'register' && (
          <>
            <Field label="Имя"><input value={f.name} onChange={set('name')} required /></Field>
            <Field label="Адрес (необязательно)" hint="Нужен, если занятия проходят у вас">
              <AddressInput value={addr} onChange={setAddr} />
            </Field>
            <Field label="Telegram (необязательно)"><input value={f.telegram} onChange={set('telegram')} placeholder="@username" /></Field>
            <Field label="О себе (необязательно)"><textarea rows={3} value={f.description} onChange={set('description')} /></Field>
          </>
        )}
        <ErrorText error={error} />
        <button className="btn primary" disabled={busy}>{mode === 'login' ? 'Войти' : 'Зарегистрироваться'}</button>
        {mode === 'login' && <p className="muted small">Забыли пароль? Напишите Анне — она подскажет.</p>}
      </form>
    </div>
  );
}
