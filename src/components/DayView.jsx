import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import {
  longDate, hm, durText, freeIntervals, isPastAt, DAY_START, DAY_END,
} from '../time.js';
import { Modal, Choice, useAction, ErrorText } from './ui.jsx';
import LessonForm from './LessonForm.jsx';
import BlockForm from './BlockForm.jsx';

const ROW = 14; // px per 15 minutes

const STATUS = { active: 'Запланировано', done: 'Проведено', cancelled: 'Отменено' };

function layout(items) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols = [];
    for (const it of cluster) {
      let c = cols.findIndex((end) => end <= it.start);
      if (c === -1) { c = cols.length; cols.push(0); }
      cols[c] = it.end;
      it.col = c;
    }
    for (const it of cluster) it.cols = cols.length;
    cluster = [];
  };
  for (const it of sorted) {
    if (it.start >= clusterEnd) { flush(); clusterEnd = it.end; } else clusterEnd = Math.max(clusterEnd, it.end);
    cluster.push(it);
  }
  flush();
  return sorted;
}

export default function DayView({ date, day, now, user, onClose, onChanged, onRoute }) {
  const isAdmin = user.isAdmin;
  const past = date < now.date;
  const [sheet, setSheet] = useState(null);
  const [students, setStudents] = useState([]);
  const scroller = useRef(null);

  useEffect(() => {
    if (isAdmin) api('GET', '/students').then(setStudents).catch(() => {});
  }, [isAdmin]);

  const free = freeIntervals(day, isAdmin, date, now);

  const items = useMemo(() => {
    if (!day) return [];
    const out = [];
    const lessons = day.lessons.filter((l) => l.status !== 'cancelled');
    if (isAdmin) {
      for (const t of day.template) out.push({ key: `t${t.id}`, kind: 'tpl', start: t.start, end: t.end, title: t.note || 'Занято', data: t });
      for (const b of day.blocks) out.push({ key: `b${b.id}`, kind: 'block', start: b.start, end: b.end, title: b.note || 'Блокировка', data: b });
    } else {
      day.busy.forEach((b, i) => out.push({ key: `x${i}`, kind: 'busy', start: b.start, end: b.end, title: 'Занято' }));
    }
    for (const l of lessons) {
      out.push({
        key: l.ref, kind: 'lesson', start: l.start, end: l.start + l.duration,
        title: isAdmin ? l.studentName : 'Ваше занятие', data: l,
      });
    }
    return layout(out);
  }, [day, isAdmin]);

  const lo = Math.min(DAY_START, ...items.map((i) => Math.floor(i.start / 60) * 60));
  const hi = Math.max(DAY_END, ...items.map((i) => Math.ceil(i.end / 60) * 60));
  const rows = (hi - lo) / 15;
  const cancelled = day?.lessons.filter((l) => l.status === 'cancelled') || [];

  const clickTimeline = (e) => {
    if (past) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const min = lo + Math.floor((e.clientY - rect.top) / ROW) * 15;
    if (isPastAt(date, min, now)) return;
    if (isAdmin) setSheet({ type: 'menu', start: min });
    else if (free.some((f) => min >= f.start && min + 15 <= f.end)) setSheet({ type: 'lesson', start: min });
  };

  const done = () => { setSheet(null); onChanged(); };
  const canAdd = !past && (isAdmin || free.length > 0);
  const firstFree = free[0]?.start ?? Math.max(DAY_START, Math.ceil((now.min + 1) / 15) * 15);

  return (
    <Modal title={longDate(date)} onClose={onClose} wide>
      <div className="day-actions">
        {canAdd && (
          <button className="btn primary sm" onClick={() => setSheet({ type: 'lesson', start: firstFree })}>
            {isAdmin ? '+ Занятие' : '+ Записаться'}
          </button>
        )}
        {isAdmin && !past && <button className="btn sm" onClick={() => setSheet({ type: 'block', start: firstFree })}>+ Блокировка</button>}
        {isAdmin && <button className="btn sm" onClick={onRoute}>🗺 Маршрут</button>}
        {past && <span className="muted small">Прошедший день — только просмотр</span>}
        {!past && !isAdmin && free.length === 0 && <span className="muted small">Свободного времени нет</span>}
      </div>
      {!past && <p className="muted small hint-line">Нажмите на {isAdmin ? 'время' : 'зелёное время'}, чтобы {isAdmin ? 'поставить занятие или блокировку' : 'записаться'}.</p>}

      <div className="timeline-wrap" ref={scroller}>
        <div className="hours">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="hour-label" style={{ height: ROW }}>{(lo + i * 15) % 60 === 0 ? hm(lo + i * 15) : ''}</div>
          ))}
        </div>
        <div className="timeline" style={{ height: rows * ROW }} onClick={clickTimeline}>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className={`grid-line ${(lo + i * 15) % 60 === 0 ? 'hour' : ''}`} style={{ top: i * ROW }} />
          ))}
          {free.map((f) => (
            <div key={f.start} className="free-band" style={{ top: (f.start - lo) / 15 * ROW, height: (f.end - f.start) / 15 * ROW }} />
          ))}
          {date === now.date && now.min >= lo && now.min <= hi && (
            <div className="now-line" style={{ top: (now.min - lo) / 15 * ROW }} />
          )}
          {items.map((it) => (
            <div
              key={it.key}
              className={`item ${it.kind} ${it.data?.status === 'done' ? 'done' : ''}`}
              style={{
                top: (it.start - lo) / 15 * ROW + 1,
                height: Math.max(ROW, (it.end - it.start) / 15 * ROW) - 2,
                left: `calc(${(it.col / it.cols) * 100}% + 2px)`,
                width: `calc(${100 / it.cols}% - 4px)`,
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (it.kind === 'lesson') setSheet({ type: 'details', lesson: it.data });
                else if (it.kind === 'block') setSheet(past ? { type: 'info', it } : { type: 'block', block: it.data });
                else if (it.kind === 'tpl') setSheet({ type: 'tpl', t: it.data });
              }}
            >
              <div className="item-title">
                {it.data?.recurring && <span title="Повторяется каждую неделю">↻ </span>}
                {it.data?.online && <span title="Онлайн">💻 </span>}
                {it.kind === 'tpl' && <span title="Из недельного шаблона">🔁 </span>}
                {it.title}
              </div>
              <div className="item-time">{hm(it.start)}–{hm(it.end)}</div>
            </div>
          ))}
        </div>
      </div>

      {isAdmin && cancelled.length > 0 && (
        <div className="cancelled-list small muted">
          Отменено: {cancelled.map((l) => `${l.studentName} ${hm(l.start)}`).join(', ')}
        </div>
      )}

      {sheet?.type === 'menu' && (
        <Choice
          title={hm(sheet.start)}
          onClose={() => setSheet(null)}
          options={[
            { label: '+ Поставить занятие', kind: 'primary', onClick: () => setSheet({ type: 'lesson', start: sheet.start }) },
            { label: '⛔ Заблокировать время', onClick: () => setSheet({ type: 'block', start: sheet.start }) },
          ]}
        />
      )}
      {sheet?.type === 'lesson' && (
        <LessonForm
          date={date} day={day} now={now} isAdmin={isAdmin} students={students}
          lesson={sheet.lesson} start={sheet.start} onClose={() => setSheet(null)} onDone={done}
        />
      )}
      {sheet?.type === 'block' && (
        <BlockForm date={date} block={sheet.block} start={sheet.start} onClose={() => setSheet(null)} onDone={done} />
      )}
      {sheet?.type === 'details' && (
        <LessonDetails
          lesson={sheet.lesson} now={now} isAdmin={isAdmin} students={students}
          onClose={() => setSheet(null)} onDone={done}
          onEdit={() => setSheet({ type: 'lesson', lesson: sheet.lesson, start: sheet.lesson.start })}
        />
      )}
      {sheet?.type === 'tpl' && <TemplateInfo t={sheet.t} date={date} past={past} onClose={() => setSheet(null)} onDone={done} />}
      {sheet?.type === 'info' && (
        <Modal title={sheet.it.title} onClose={() => setSheet(null)}>
          <p>{hm(sheet.it.start)}–{hm(sheet.it.end)}</p>
          {sheet.it.data?.address && <p className="muted">📍 {sheet.it.data.address}</p>}
        </Modal>
      )}
    </Modal>
  );
}

function LessonDetails({ lesson: l, now, isAdmin, students, onClose, onDone, onEdit }) {
  const [ask, setAsk] = useState(null);
  const { busy, error, run } = useAction();
  const editable = !isPastAt(l.date, l.start, now) && l.status !== 'cancelled';
  const st = students.find((s) => s.id === l.studentId);

  const act = (fn) => run(async () => { await fn(); onDone(); });
  const withScope = (title, fn) => {
    if (!l.recurring) return act(() => fn('one'));
    setAsk({ title, fn });
  };

  return (
    <Modal title={isAdmin ? l.studentName : 'Ваше занятие'} onClose={onClose}>
      <div className="details">
        <div><b>{hm(l.start)}–{hm(l.start + l.duration)}</b> · {durText(l.duration)}</div>
        <div>Статус: {STATUS[l.status]}</div>
        {l.recurring && <div>↻ Повторяется каждую неделю</div>}
        {l.online ? <div>💻 Онлайн</div> : isAdmin && l.address && <div>📍 {l.address}</div>}
        {isAdmin && st?.telegram && <div>Telegram: {st.telegram}</div>}
        {isAdmin && l.studentDeleted && <div className="muted">Ученик удалён</div>}
      </div>
      <ErrorText error={error} />
      {editable && (
        <div className="stack">
          <button className="btn primary" onClick={onEdit} disabled={busy}>Изменить</button>
          <button className="btn" disabled={busy} onClick={() => withScope('Отменить занятие', (scope) => api('POST', `/lessons/${l.ref}/cancel`, { scope }))}>
            Отменить занятие
          </button>
          {l.recurring && (
            <button className="btn" disabled={busy} onClick={() => act(() => api('POST', `/lessons/${l.ref}/stop-repeat`))}>
              ⏹ Остановить повтор после этого занятия
            </button>
          )}
          {isAdmin && (
            <button className="btn danger" disabled={busy} onClick={() => withScope('Удалить занятие', (scope) => api('DELETE', `/lessons/${l.ref}?scope=${scope}`))}>
              Удалить (без следа в истории)
            </button>
          )}
        </div>
      )}
      {ask && (
        <Choice
          title={ask.title}
          text="Это повторяющееся занятие."
          onClose={() => setAsk(null)}
          options={[
            { label: 'Только это занятие', kind: 'primary', onClick: () => { setAsk(null); act(() => ask.fn('one')); } },
            { label: 'Это и все следующие', onClick: () => { setAsk(null); act(() => ask.fn('following')); } },
          ]}
        />
      )}
    </Modal>
  );
}

function TemplateInfo({ t, date, past, onClose, onDone }) {
  const { busy, error, run } = useAction();
  return (
    <Modal title={t.note || 'Занято (шаблон)'} onClose={onClose}>
      <p>{hm(t.start)}–{hm(t.end)} · из недельного шаблона</p>
      <p className="muted small">Изменить сам шаблон можно во вкладке «Неделя».</p>
      <ErrorText error={error} />
      {!past && (
        <button className="btn" disabled={busy} onClick={() => run(async () => { await api('POST', `/template/${t.id}/skip`, { date }); onDone(); })}>
          Освободить только в этот день
        </button>
      )}
    </Modal>
  );
}
