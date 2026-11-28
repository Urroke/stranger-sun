import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { WD_LONG, hm } from '../time.js';
import { Modal, Field, TimeSelect, ErrorText, useAction } from './ui.jsx';

export default function Template() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState(null);

  const load = useCallback(() => api('GET', '/template').then(setList).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="page">
      <h2>Недельный шаблон</h2>
      <p className="muted small">
        По умолчанию вы свободны с 08:00 до 20:00. Здесь отмечается время, которое занято <b>каждую неделю</b>.
        Ученики в это время записаться не смогут. Изменения действуют с сегодняшнего дня.
      </p>
      {error && <div className="error">{error}</div>}
      {list && WD_LONG.map((name, wd) => {
        const items = list.filter((t) => t.weekday === wd);
        return (
          <div key={wd} className="card tpl-day">
            <div className="tpl-head">
              <b>{name}</b>
              <button className="mini-btn" onClick={() => setEdit({ weekday: wd, start: 12 * 60, end: 13 * 60, note: '' })}>+ Занято</button>
            </div>
            {items.length === 0 && <div className="small muted">Свободна весь день</div>}
            {items.map((t) => (
              <button key={t.id} className="tpl-item" onClick={() => setEdit(t)}>
                <span>{hm(t.start)}–{hm(t.end)}</span>
                <span className="muted">{t.note}</span>
              </button>
            ))}
          </div>
        );
      })}
      {edit && <TemplateForm t={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function TemplateForm({ t, onClose, onDone }) {
  const [f, setF] = useState(t);
  const { busy, error, run } = useAction();
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      if (f.end <= f.start) throw new Error('Конец должен быть позже начала');
      if (t.id) await api('PUT', `/template/${t.id}`, f);
      else await api('POST', '/template', f);
      onDone();
    });
  };
  return (
    <Modal title={t.id ? 'Изменить занятое время' : 'Занятое время'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="День недели">
          <select value={f.weekday} onChange={(e) => setF({ ...f, weekday: +e.target.value })}>
            {WD_LONG.map((n, i) => <option key={i} value={i}>{n}</option>)}
          </select>
        </Field>
        <div className="row2">
          <Field label="С"><TimeSelect value={f.start} onChange={(v) => setF({ ...f, start: v })} /></Field>
          <Field label="До"><TimeSelect value={f.end} onChange={(v) => setF({ ...f, end: v })} from={15} to={24 * 60} /></Field>
        </div>
        <Field label="Пометка (видите только вы)"><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Например: спортзал" /></Field>
        <ErrorText error={error} />
        <button className="btn primary" disabled={busy}>Сохранить</button>
        {t.id && (
          <button type="button" className="btn danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/template/${t.id}`); onDone(); })}>
            Удалить из шаблона
          </button>
        )}
      </form>
    </Modal>
  );
}
