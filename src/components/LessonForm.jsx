import React, { useMemo, useState } from 'react';
import { api } from '../api.js';
import { freeIntervals, dayBusy, hm } from '../time.js';
import { Modal, Field, TimeSelect, DurationSelect, ErrorText, useAction, Choice } from './ui.jsx';

export default function LessonForm({ date, day, now, isAdmin, students, lesson, start, onClose, onDone }) {
  const editing = !!lesson;
  const [studentId, setStudentId] = useState(lesson?.studentId || '');
  const [newDate, setNewDate] = useState(lesson?.date || date);
  const [s, setS] = useState(lesson?.start ?? start);
  const [duration, setDuration] = useState(lesson?.duration || 60);
  const [online, setOnline] = useState(lesson?.online || false);
  const [recurring, setRecurring] = useState(lesson?.recurring || false);
  const [search, setSearch] = useState('');
  const [askScope, setAskScope] = useState(false);
  const { busy, error, run, setError } = useAction();

  // Student: only free starts; duration limited by the free interval.
  const free = useMemo(() => freeIntervals(day, isAdmin, date, now, lesson?.ref), [day, isAdmin, date, now, lesson]);
  const studentStarts = useMemo(() => {
    const out = [];
    for (const f of free) for (let m = f.start; m + 15 <= f.end; m += 15) out.push(m);
    return out;
  }, [free]);
  const interval = free.find((f) => s >= f.start && s < f.end);
  const maxDur = isAdmin ? 8 * 60 : interval ? interval.end - s : 15;
  const dur = Math.min(duration, maxDur);

  const filtered = students.filter((st) => st.name.toLowerCase().includes(search.toLowerCase()));

  const save = (scope) => run(async () => {
    if (isAdmin && !studentId) throw new Error('Выберите ученика');
    const body = { date: newDate, start: s, duration: dur, online, recurring, scope };
    if (isAdmin) body.studentId = studentId;
    if (isAdmin && newDate === date) {
      const overlap = dayBusy(day, true, lesson?.ref).some((b) => b.start < s + dur && s < b.end);
      // eslint-disable-next-line no-alert
      if (overlap && !window.confirm('Это время пересекается с занятым. Всё равно поставить?')) return;
    }
    if (editing) await api('PUT', `/lessons/${lesson.ref}`, body);
    else await api('POST', '/lessons', body);
    onDone();
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (editing && lesson.recurring) setAskScope(true);
    else save('one');
  };

  return (
    <Modal title={editing ? 'Изменить занятие' : isAdmin ? 'Новое занятие' : 'Записаться'} onClose={onClose}>
      <form onSubmit={submit} className="form">
        {isAdmin && (
          <Field label="Ученик">
            {students.length > 6 && (
              <input placeholder="Поиск…" value={search} onChange={(e) => setSearch(e.target.value)} />
            )}
            <div className="student-pick">
              {filtered.map((st) => (
                <button
                  type="button" key={st.id}
                  className={`pick ${studentId === st.id ? 'on' : ''}`}
                  onClick={() => setStudentId(st.id)}
                >
                  {st.name}{!st.address && <span className="muted small"> · без адреса</span>}
                </button>
              ))}
              {!students.length && <span className="muted small">Учеников пока нет — добавьте во вкладке «Ученики».</span>}
            </div>
          </Field>
        )}
        {isAdmin && editing && (
          <Field label="Дата"><input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required /></Field>
        )}
        <div className="row2">
          <Field label="Начало">
            {isAdmin
              ? <TimeSelect value={s} onChange={setS} />
              : <TimeSelect value={s} onChange={setS} options={studentStarts.length ? studentStarts : [s]} />}
          </Field>
          <Field label="Длительность" hint={`до ${hm(s + dur)}`}>
            <DurationSelect value={dur} onChange={setDuration} max={maxDur} />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} /> 💻 Онлайн
        </label>
        {(!editing || !lesson.recurring) && (
          <button type="button" className={`repeat-toggle ${recurring ? 'on' : ''}`} onClick={() => setRecurring(!recurring)}>
            <span className="repeat-icon">↻</span>
            {recurring ? 'Повторяется каждую неделю' : 'Сделать повторяющимся (каждую неделю)'}
          </button>
        )}
        <ErrorText error={error} />
        <button className="btn primary" disabled={busy}>{editing ? 'Сохранить' : isAdmin ? 'Поставить' : 'Записаться'}</button>
      </form>
      {askScope && (
        <Choice
          title="Изменить повторяющееся занятие"
          onClose={() => setAskScope(false)}
          options={[
            { label: 'Только это занятие', kind: 'primary', onClick: () => { setAskScope(false); save('one'); } },
            { label: 'Это и все следующие', onClick: () => { setAskScope(false); save('following'); } },
          ]}
        />
      )}
    </Modal>
  );
}
