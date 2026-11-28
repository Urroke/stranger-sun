import React, { useState } from 'react';
import { api } from '../api.js';
import AddressInput from './AddressInput.jsx';
import { Modal, Field, TimeSelect, ErrorText, useAction } from './ui.jsx';

export default function BlockForm({ date, block, start, onClose, onDone }) {
  const [s, setS] = useState(block?.start ?? start);
  const [e, setE] = useState(block?.end ?? Math.min(start + 60, 24 * 60));
  const [note, setNote] = useState(block?.note || '');
  const [addr, setAddr] = useState(block?.lat != null ? { address: block.address, lat: block.lat, lng: block.lng } : null);
  const { busy, error, run } = useAction();

  const save = (ev) => {
    ev.preventDefault();
    run(async () => {
      if (e <= s) throw new Error('Конец должен быть позже начала');
      const body = { date, start: s, end: e, note, address: addr?.address, lat: addr?.lat, lng: addr?.lng };
      if (block) await api('PUT', `/blocks/${block.id}`, body);
      else await api('POST', '/blocks', body);
      onDone();
    });
  };

  return (
    <Modal title={block ? 'Блокировка' : 'Заблокировать время'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="row2">
          <Field label="С"><TimeSelect value={s} onChange={setS} /></Field>
          <Field label="До"><TimeSelect value={e} onChange={setE} from={15} to={24 * 60} /></Field>
        </div>
        <Field label="Причина" hint="Видите только вы. Ученики увидят просто «занято».">
          <input value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Например: ресторан" />
        </Field>
        <Field label="Адрес (необязательно)" hint="Если указать — точка попадёт в маршрут дня">
          <AddressInput value={addr} onChange={setAddr} />
        </Field>
        <ErrorText error={error} />
        <button className="btn primary" disabled={busy}>Сохранить</button>
        {block && (
          <button
            type="button" className="btn danger" disabled={busy}
            onClick={() => run(async () => { await api('DELETE', `/blocks/${block.id}`); onDone(); })}
          >
            Удалить блокировку
          </button>
        )}
      </form>
    </Modal>
  );
}
