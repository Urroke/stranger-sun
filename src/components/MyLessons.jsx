import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { addDays, nowLocal } from '../time.js';
import LessonList from './LessonList.jsx';

export default function MyLessons() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const t = nowLocal().date;
    api('GET', `/my-lessons?from=${addDays(t, -180)}&to=${addDays(t, 31)}`).then(setItems).catch((e) => setError(e.message));
  }, []);
  return (
    <div className="page">
      <h2>Мои занятия</h2>
      {error && <div className="error">{error}</div>}
      {items ? <LessonList items={items} /> : !error && <div className="muted">Загрузка…</div>}
    </div>
  );
}
