import React from 'react';
import { shortDate, hm, durText } from '../time.js';

const STATUS = { active: 'Запланировано', done: 'Проведено', cancelled: 'Отменено' };

export default function LessonList({ items }) {
  const upcoming = items.filter((l) => l.status === 'active');
  const past = items.filter((l) => l.status !== 'active').reverse();
  const row = (l) => (
    <li key={l.ref} className={`lesson-row ${l.status}`}>
      <span className="lr-date">{shortDate(l.date)}</span>
      <span>{hm(l.start)}–{hm(l.start + l.duration)}</span>
      <span className="muted small">{durText(l.duration)}{l.online ? ' · 💻' : ''}{l.recurring ? ' · ↻' : ''}</span>
      <span className={`status ${l.status}`}>{STATUS[l.status]}</span>
    </li>
  );
  return (
    <div className="lesson-list">
      <h3>Предстоящие</h3>
      {upcoming.length ? <ul>{upcoming.map(row)}</ul> : <p className="muted small">Нет</p>}
      <h3>История</h3>
      {past.length ? <ul>{past.map(row)}</ul> : <p className="muted small">Пока пусто</p>}
    </div>
  );
}
