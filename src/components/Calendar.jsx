import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import {
  addDays, mondayOf, nowLocal, dm, WD_SHORT, MONTHS, freeIntervals, hasFree, hm,
} from '../time.js';
import DayView from './DayView.jsx';
import RouteMap from './RouteMap.jsx';

export default function Calendar({ user }) {
  const isAdmin = user.isAdmin;
  const [now, setNow] = useState(nowLocal());
  const [days, setDays] = useState(null);
  const [error, setError] = useState('');
  const [openDay, setOpenDay] = useState(null);
  const [routeDay, setRouteDay] = useState(null);
  const todayRow = useRef(null);
  const scrolled = useRef(false);

  const first = mondayOf(addDays(now.date, -31));
  const last = addDays(mondayOf(addDays(now.date, 31)), 6);

  const load = useCallback(async () => {
    try {
      const r = await api('GET', `/schedule?from=${first}&to=${last}`);
      setDays(r.days);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [first, last]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { setNow(nowLocal()); load(); }, 60000);
    return () => clearInterval(t);
  }, [load]);

  useLayoutEffect(() => {
    if (days && !scrolled.current && todayRow.current) {
      todayRow.current.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -110);
      scrolled.current = true;
    }
  }, [days]);

  const weeks = useMemo(() => {
    const out = [];
    for (let m = first; m <= last; m = addDays(m, 7)) out.push(m);
    return out;
  }, [first, last]);
  const thisMonday = mondayOf(now.date);

  return (
    <div className="calendar">
      <div className="cal-head">
        {WD_SHORT.map((w) => <div key={w}>{w}</div>)}
      </div>
      {error && <div className="error">{error}</div>}
      {!days && !error && <div className="muted center">Загрузка…</div>}
      {days && weeks.map((mon, wi) => {
        const ds = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
        const firstOfMonth = ds.find((d) => d.endsWith('-01'));
        const label = wi === 0 ? ds[0] : firstOfMonth;
        return (
          <React.Fragment key={mon}>
            {label && <div className="month-label">{MONTHS[+label.slice(5, 7) - 1]} {label.slice(0, 4)}</div>}
            <div className={`week ${mon === thisMonday ? 'this-week' : ''}`} ref={mon === thisMonday ? todayRow : null}>
              {ds.map((d) => (
                <DayCell
                  key={d} date={d} day={days[d]} now={now} isAdmin={isAdmin}
                  onOpen={() => setOpenDay(d)} onRoute={() => setRouteDay(d)}
                />
              ))}
            </div>
          </React.Fragment>
        );
      })}
      {days && (
        <div className="legend muted small">
          {isAdmin
            ? <>Число — занятия в этот день. <span className="dot green" /> есть свободный час, <span className="dot red" /> нет. 🗺 — маршрут.</>
            : <><span className="sw green" /> есть свободное время, <span className="sw red" /> всё занято, <span className="chip-own">10:00</span> ваша запись.</>}
        </div>
      )}
      {openDay && days && (
        <DayView
          date={openDay} day={days[openDay]} now={now} user={user}
          onClose={() => setOpenDay(null)} onChanged={load}
          onRoute={() => setRouteDay(openDay)}
        />
      )}
      {routeDay && <RouteMap date={routeDay} onClose={() => setRouteDay(null)} />}
    </div>
  );
}

function DayCell({ date, day, now, isAdmin, onOpen, onRoute }) {
  const past = date < now.date;
  const isToday = date === now.date;
  const active = day ? day.lessons.filter((l) => l.status !== 'cancelled') : [];
  const free = past ? [] : freeIntervals(day, isAdmin, date, now);
  const hf = hasFree(free);
  const inPerson = active.some((l) => !l.online);

  let cls = 'day';
  if (past) cls += ' past';
  if (isToday) cls += ' today';
  if (!isAdmin && !past) cls += hf ? ' free' : ' full';

  return (
    <div className={cls} onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="day-top">
        <span className="day-date">{dm(date)}</span>
        {isAdmin && !past && <span className={`dot ${hf ? 'green' : 'red'}`} title={hf ? 'Есть свободное время' : 'Свободного времени нет'} />}
      </div>
      {isAdmin ? (
        <div className="day-body">
          {active.length > 0 && <span className="count">{active.length}</span>}
          {inPerson && (
            <button className="map-btn" title="Маршрут" onClick={(e) => { e.stopPropagation(); onRoute(); }}>🗺</button>
          )}
        </div>
      ) : (
        <div className="day-body own">
          {active.slice(0, 2).map((l) => <span key={l.ref} className="chip-own">{hm(l.start)}</span>)}
          {active.length > 2 && <span className="small">+{active.length - 2}</span>}
        </div>
      )}
    </div>
  );
}
