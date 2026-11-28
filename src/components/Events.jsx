import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const fmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'America/Vancouver', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export default function Events({ onRead }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api('GET', '/events')
      .then((l) => {
        setList(l);
        if (l.some((e) => !e.is_read)) api('POST', '/events/read-all').then(onRead).catch(() => {});
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="page">
      <h2>События</h2>
      {error && <div className="error">{error}</div>}
      {list && !list.length && <p className="muted">Пока ничего не происходило.</p>}
      <ul className="events">
        {list?.map((e) => (
          <li key={e.id} className={e.is_read ? '' : 'unread'}>
            <span className="small muted">{fmt.format(new Date(e.created_at))}</span>
            <span>{e.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
