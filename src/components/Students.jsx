import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import AddressInput from './AddressInput.jsx';
import { Modal, Field, ErrorText, useAction, CopyButton } from './ui.jsx';
import LessonList from './LessonList.jsx';
import { addDays, nowLocal } from '../time.js';

export default function Students() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sheet, setSheet] = useState(null);

  const load = useCallback(() => {
    api('GET', '/students').then(setList).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const done = () => { setSheet(null); load(); };
  const shown = (list || []).filter((s) => `${s.name} ${s.login || ''}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="page">
      <div className="page-head">
        <h2>Ученики</h2>
        <button className="btn primary sm" onClick={() => setSheet({ type: 'edit' })}>+ Добавить</button>
      </div>
      <input className="search" placeholder="Поиск…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {error && <div className="error">{error}</div>}
      {!list && !error && <div className="muted">Загрузка…</div>}
      {list && !list.length && <p className="muted">Учеников пока нет. Дайте ссылку на сайт — они зарегистрируются сами, или добавьте вручную.</p>}
      <div className="cards">
        {shown.map((s) => (
          <div key={s.id} className="card student">
            <div className="student-name">{s.name}</div>
            {s.login ? (
              <div className="small cred">
                Логин: <b>{s.login}</b> · Пароль: <code>{s.password}</code> <CopyButton text={s.password} />
              </div>
            ) : (
              <div className="small muted">Без аккаунта (запись)</div>
            )}
            {s.telegram && <div className="small">Telegram: {s.telegram}</div>}
            <div className="small muted">{s.address ? `📍 ${s.address}` : 'Адрес не указан'}</div>
            {s.description && <div className="small muted desc">{s.description}</div>}
            <div className="card-actions">
              <button className="mini-btn" onClick={() => setSheet({ type: 'edit', s })}>Изменить</button>
              <button className="mini-btn" onClick={() => setSheet({ type: 'history', s })}>История</button>
              <button className="mini-btn" onClick={() => setSheet({ type: 'merge', s })}>Объединить…</button>
              <button className="mini-btn danger" onClick={() => setSheet({ type: 'delete', s })}>Удалить</button>
            </div>
          </div>
        ))}
      </div>
      {sheet?.type === 'edit' && <StudentForm s={sheet.s} onClose={() => setSheet(null)} onDone={done} />}
      {sheet?.type === 'merge' && <MergeForm s={sheet.s} list={list} onClose={() => setSheet(null)} onDone={done} />}
      {sheet?.type === 'delete' && <DeleteForm s={sheet.s} onClose={() => setSheet(null)} onDone={done} />}
      {sheet?.type === 'history' && <History s={sheet.s} onClose={() => setSheet(null)} />}
    </div>
  );
}

function StudentForm({ s, onClose, onDone }) {
  const [f, setF] = useState({
    name: s?.name || '', login: s?.login || '', password: s?.password || '',
    telegram: s?.telegram || '', description: s?.description || '',
  });
  const [addr, setAddr] = useState(s?.lat != null ? { address: s.address, lat: s.lat, lng: s.lng } : null);
  const { busy, error, run } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const body = { ...f, address: addr?.address || null, lat: addr?.lat ?? null, lng: addr?.lng ?? null };
      if (s) await api('PUT', `/students/${s.id}`, body);
      else await api('POST', '/students', body);
      onDone();
    });
  };

  return (
    <Modal title={s ? 'Изменить ученика' : 'Новый ученик'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="Имя"><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Адрес"><AddressInput value={addr} onChange={setAddr} /></Field>
        <Field label="Telegram"><input value={f.telegram} onChange={set('telegram')} placeholder="@username" /></Field>
        <Field label="Описание"><textarea rows={3} value={f.description} onChange={set('description')} /></Field>
        <div className="row2">
          <Field label="Логин" hint="Пусто — без входа"><input value={f.login} onChange={set('login')} autoCapitalize="none" /></Field>
          <Field label="Пароль"><input value={f.password} onChange={set('password')} /></Field>
        </div>
        <ErrorText error={error} />
        <button className="btn primary" disabled={busy}>Сохранить</button>
      </form>
    </Modal>
  );
}

function MergeForm({ s, list, onClose, onDone }) {
  const [otherId, setOtherId] = useState('');
  const { busy, error, run } = useAction();
  const others = list.filter((x) => x.id !== s.id);
  return (
    <Modal title={`Объединить: ${s.name}`} onClose={onClose}>
      <p className="small muted">
        Выберите вторую запись этого же человека. Имя, адрес и описание останутся от «{s.name}».
        Логин и пароль возьмутся у той записи, где они есть. Все занятия перейдут сюда, вторая запись исчезнет.
      </p>
      <Field label="Вторая запись">
        <select value={otherId} onChange={(e) => setOtherId(e.target.value)}>
          <option value="">— выберите —</option>
          {others.map((o) => <option key={o.id} value={o.id}>{o.name}{o.login ? ` (${o.login})` : ' (без аккаунта)'}</option>)}
        </select>
      </Field>
      <ErrorText error={error} />
      <button
        className="btn primary" disabled={busy || !otherId}
        onClick={() => run(async () => { await api('POST', `/students/${s.id}/merge`, { otherId: +otherId }); onDone(); })}
      >
        Объединить
      </button>
    </Modal>
  );
}

function DeleteForm({ s, onClose, onDone }) {
  const { busy, error, run } = useAction();
  return (
    <Modal title={`Удалить ${s.name}?`} onClose={onClose}>
      <p>Будущие занятия этого ученика удалятся, прошлые останутся в истории. Войти под этим аккаунтом будет нельзя.</p>
      <ErrorText error={error} />
      <div className="stack">
        <button className="btn danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/students/${s.id}`); onDone(); })}>
          Удалить
        </button>
        <button className="btn ghost" onClick={onClose}>Отмена</button>
      </div>
    </Modal>
  );
}

function History({ s, onClose }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const t = nowLocal().date;
    api('GET', `/students/${s.id}/lessons?from=${addDays(t, -180)}&to=${addDays(t, 31)}`)
      .then(setItems).catch((e) => setError(e.message));
  }, [s.id]);
  return (
    <Modal title={`История: ${s.name}`} onClose={onClose}>
      {error && <div className="error">{error}</div>}
      {items ? <LessonList items={items} /> : !error && <div className="muted">Загрузка…</div>}
    </Modal>
  );
}
