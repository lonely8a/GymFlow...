import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { soles } from '../lib/format';
import { Aviso, Badge, Campo, Modal, Tabla, Titulo } from '../components/ui';

export default function Planes({ isAdmin }) {
  const [lista, setLista] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const cargar = () => api('/planes', { params: { todos: 1 } }).then(setLista).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, []);

  async function guardar(e) {
    e.preventDefault(); setError('');
    const body = { nombre: form.nombre, descripcion: form.descripcion || '', duracion_dias: Number(form.duracion_dias), precio: Number(form.precio), activo: form.activo ?? true };
    try {
      await (form.id ? api(`/planes/${form.id}`, { method: 'PUT', body }) : api('/planes', { method: 'POST', body }));
      setForm(null); cargar();
    } catch (err) { setError(err.message); }
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div>
      <Titulo acciones={isAdmin && <button className="btn-primary" onClick={() => setForm({ nombre: '', descripcion: '', duracion_dias: 30, precio: 90, activo: true })}>+ Nuevo plan</button>}>Planes de membresía</Titulo>
      <Aviso>{error}</Aviso>
      <Tabla cols={['Plan', 'Duración', 'Precio', 'Estado', '']}>
        {lista.map((p) => (
          <tr key={p.id}>
            <td className="td font-medium">{p.nombre}<div className="text-xs font-normal text-slate-500">{p.descripcion}</div></td>
            <td className="td">{p.duracion_dias} días</td>
            <td className="td">{soles(p.precio)}</td>
            <td className="td"><Badge valor={p.activo ? 'activa' : 'cancelada'} /></td>
            <td className="td text-right">{isAdmin && <button className="text-sm text-brand-600 hover:underline" onClick={() => setForm(p)}>Editar</button>}</td>
          </tr>
        ))}
      </Tabla>
      {form && (
        <Modal titulo={form.id ? 'Editar plan' : 'Nuevo plan'} onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="space-y-3">
            <Campo label="Nombre"><input className="input" value={form.nombre} onChange={set('nombre')} required /></Campo>
            <Campo label="Descripción"><input className="input" value={form.descripcion || ''} onChange={set('descripcion')} /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Duración (días)"><input className="input" type="number" min="1" value={form.duracion_dias} onChange={set('duracion_dias')} required /></Campo>
              <Campo label="Precio (S/)"><input className="input" type="number" min="0" step="0.01" value={form.precio} onChange={set('precio')} required /></Campo>
            </div>
            {form.id && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.activo} onChange={set('activo')} /> Plan activo</label>}
            <Aviso>{error}</Aviso>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancelar</button><button className="btn-primary">Guardar</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
