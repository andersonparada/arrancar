import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AsuetoDeEmpresa } from '../../servicios/asuetos-de-empresa.api';
import { detallesDeAsuetoDeEmpresa, ordenarAsuetos, textoDeCuando } from './detalles-de-asueto-de-empresa';
import { datosDeAsuetoDeEmpresa, edicionDe, opcionesDeLocalidades } from './edicion-de-asueto-de-empresa';

// Las fechas leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const dia: AsuetoDeEmpresa = {
  id: 'a-1',
  localidadId: null,
  localidadNombre: null,
  nombre: 'Día del trabajador de la finca',
  repeticion: 'anual',
  mes: 6,
  dia: 12,
  fecha: null,
  medioDia: false,
  activo: true,
};

describe('asuetos de la empresa', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeAsuetoDeEmpresa(edicionDe(dia))).toEqual({
      localidadId: null,
      nombre: 'Día del trabajador de la finca',
      repeticion: 'anual',
      mes: 6,
      dia: 12,
      fecha: null,
      medioDia: false,
      activo: true,
    });
  });

  it('un asueto nuevo rige en todas las localidades', () => {
    expect(datosDeAsuetoDeEmpresa(edicionDe()).localidadId).toBeNull();
  });

  it('uno de una sola fecha no manda mes ni día, y uno anual no manda la fecha', () => {
    const unica = { ...edicionDe(dia), repeticion: 'unica' as const, fecha: '2026-04-03' };
    expect(datosDeAsuetoDeEmpresa(unica)).toMatchObject({ mes: null, dia: null, fecha: '2026-04-03' });
    const anual = { ...edicionDe(dia), fecha: '2026-04-03' };
    expect(datosDeAsuetoDeEmpresa(anual)).toMatchObject({ mes: 6, dia: 12, fecha: null });
  });

  it('dice cuándo cae y a qué localidades alcanza', () => {
    expect(textoDeCuando(dia)).toBe('12 de junio, todos los años');
    expect(detallesDeAsuetoDeEmpresa(dia)[0]?.valor).toBe('Todas las localidades');
  });

  it('ordena con el de todas las localidades primero y luego por localidad y nombre', () => {
    const zona = { ...dia, id: 'a-2', localidadId: 'l-1', localidadNombre: 'Zona 1' };
    const aldea = { ...dia, id: 'a-3', localidadId: 'l-2', localidadNombre: 'Aldea' };
    expect(ordenarAsuetos([zona, aldea, dia]).map((a) => a.id)).toEqual(['a-1', 'a-3', 'a-2']);
  });

  it('las localidades salen por nombre tras «Todas» y se conserva la del asueto aunque no se vea la lista', () => {
    const edicion = edicionDe({ ...dia, localidadId: 'l-9', localidadNombre: 'Finca El Carmen' });
    const opciones = opcionesDeLocalidades(
      [
        { id: 'l-2', nombre: 'Zona 1', activo: true },
        { id: 'l-3', nombre: 'Aldea', activo: false },
      ],
      edicion,
    );
    expect(opciones.map((o) => o.texto)).toEqual(['Todas las localidades', 'Finca El Carmen', 'Zona 1']);
  });
});
