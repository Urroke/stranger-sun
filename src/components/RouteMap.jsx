import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { longDate, hm, durText } from '../time.js';
import { Modal } from './ui.jsx';

const MODES = [
  ['transit', '🚌 Транспорт', 'transit'],
  ['taxi', '🚕 Такси', 'driving'],
  ['walk', '🚶 Пешком', 'walking'],
];

let mapsPromise;
function loadGoogleMaps() {
  if (window.google?.maps) return Promise.resolve();
  if (!mapsPromise) {
    mapsPromise = api('GET', '/config').then(({ mapsKey }) => new Promise((resolve, reject) => {
      if (!mapsKey) { reject(new Error('Ключ Google Maps не настроен на сервере')); return; }
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${mapsKey}&v=weekly&libraries=geometry&language=ru`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Не удалось загрузить Google Maps'));
      document.head.appendChild(s);
    }));
    mapsPromise.catch(() => { mapsPromise = null; });
  }
  return mapsPromise;
}

const LEG_COLORS = ['#e8590c', '#1c7ed6', '#2f9e44', '#ae3ec9', '#f08c00', '#0c8599', '#c2255c'];

export default function RouteMap({ date, onClose }) {
  const [mode, setMode] = useState('transit');
  const [route, setRoute] = useState(null);
  const [error, setError] = useState('');
  const mapEl = useRef(null);
  const mapObj = useRef(null);
  const overlays = useRef([]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    api('GET', `/route?date=${date}&mode=${mode}`)
      .then((r) => alive && setRoute(r))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [date, mode]);

  useEffect(() => {
    if (!route?.points?.length) return;
    loadGoogleMaps().then(() => {
      const g = window.google.maps;
      if (!mapEl.current) return;
      if (!mapObj.current || mapObj.current.getDiv() !== mapEl.current) {
        overlays.current = [];
        mapObj.current = new g.Map(mapEl.current, { center: { lat: 49.2827, lng: -123.1207 }, zoom: 12, mapTypeControl: false, streetViewControl: false });
      }
      overlays.current.forEach((o) => o.setMap(null));
      overlays.current = [];
      const bounds = new g.LatLngBounds();
      let n = 0;
      route.points.forEach((p, i) => {
        if (p.kind === 'home' && i > 0) return;
        const label = p.kind === 'home' ? '🏠' : String(++n);
        overlays.current.push(new g.Marker({ map: mapObj.current, position: { lat: p.lat, lng: p.lng }, label, title: p.title }));
        bounds.extend({ lat: p.lat, lng: p.lng });
      });
      route.legs.forEach((l, i) => {
        if (!l.polyline) return;
        const path = g.geometry.encoding.decodePath(l.polyline);
        path.forEach((pt) => bounds.extend(pt));
        overlays.current.push(new g.Polyline({
          map: mapObj.current, path, strokeColor: LEG_COLORS[i % LEG_COLORS.length], strokeWeight: 5, strokeOpacity: 0.8,
        }));
      });
      mapObj.current.fitBounds(bounds, 40);
    }).catch((e) => setError(e.message));
  }, [route]);

  const gmapsUrl = () => {
    const pts = route.points.map((p) => `${p.lat},${p.lng}`);
    const travel = MODES.find((m) => m[0] === mode)[2];
    const u = new URL('https://www.google.com/maps/dir/');
    u.searchParams.set('api', '1');
    u.searchParams.set('origin', pts[0]);
    u.searchParams.set('destination', pts[pts.length - 1]);
    if (pts.length > 2) u.searchParams.set('waypoints', pts.slice(1, -1).join('|'));
    u.searchParams.set('travelmode', travel);
    return u.toString();
  };

  const totalMin = route?.legs?.reduce((a, l) => a + (l.minutes || 0), 0) || 0;
  const totalKm = (route?.legs?.reduce((a, l) => a + (l.meters || 0), 0) || 0) / 1000;
  let num = 0;
  const names = route?.points?.map((p, i) => (p.kind === 'home' ? '🏠 Дом' : `${++num}. ${p.title}`));

  return (
    <Modal title={`Маршрут · ${longDate(date)}`} onClose={onClose} wide>
      <div className="seg">
        {MODES.map(([id, label]) => (
          <button key={id} className={mode === id ? 'on' : ''} onClick={() => setMode(id)}>{label}</button>
        ))}
      </div>
      {error && <div className="error">{error}</div>}
      {loading && <div className="muted small">Строю маршрут…</div>}
      {route && !route.points?.length && <p className="muted">В этот день нет очных занятий с адресом.</p>}
      {route && !route.home && route.points?.length > 0 && (
        <p className="field-hint warn">Домашний адрес не указан — маршрут без начала и конца дома. Укажите его в «Настройках».</p>
      )}
      {route?.points?.length > 0 && (
        <>
          <div className="map" ref={mapEl} />
          <div className="route-total">
            Всего в пути: <b>{durText(totalMin)}</b> · {totalKm.toFixed(1)} км
            <a className="btn sm" href={gmapsUrl()} target="_blank" rel="noreferrer">Открыть в Google Maps</a>
          </div>
          <ol className="legs">
            {route.legs.map((l, i) => {
              const from = route.points[l.from];
              const to = route.points[l.to];
              return (
                <li key={i} className={l.late ? 'late' : ''}>
                  <span className="leg-color" style={{ background: LEG_COLORS[i % LEG_COLORS.length] }} />
                  <div>
                    <div>{names[l.from]} → {names[l.to]}</div>
                    <div className="small muted">
                      {l.error ? `⚠️ ${l.error}` : `${durText(l.minutes)} · ${(l.meters / 1000).toFixed(1)} км`}
                      {from.kind === 'home' && l.minutes != null && ` · выйти в ${hm(to.start - l.minutes)}`}
                      {to.kind === 'home' && l.minutes != null && ` · дома в ${hm(from.end + l.minutes)}`}
                      {l.gap != null && ` · между занятиями ${durText(l.gap)}`}
                    </div>
                    {l.late && <div className="small warn">⚠️ Не успеваете доехать!</div>}
                    {to.address && <div className="small muted">📍 {to.address}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {route?.skipped?.length > 0 && <p className="small muted">Не в маршруте: {route.skipped.join(', ')}</p>}
    </Modal>
  );
}
