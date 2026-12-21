import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { accionesDeProteccion, detallesDeProteccion, estadoDeProteccion } from './detalles-de-proteccion';

const base = {
  id: 'p1',
  trabajadorId: 't1',
  relacionId: 'r1',
  fechaDeAviso: '2026-03-01',
  fechaDeCertificacion: null,
  fechaProbableDeParto: null,
  fechaRealDeParto: null,
  fechaFinDeLactancia: null,
  fechaFinDeProteccion: null,
  protegidaHasta: null,
  autorizacion: null,
  anuladaEn: null,
};

beforeEach(() => setActivePinia(createPinia()));

describe('estado y acciones de un registro', () => {
  it('uno anulado no ofrece acciones', () => {
    const anulado = { ...base, anuladaEn: '2026-04-01T00:00:00Z' };
    expect(estadoDeProteccion(anulado)).toEqual({ texto: 'Anulado', tono: 'rojo' });
    expect(Object.values(accionesDeProteccion(anulado))).toEqual([false, false, false, false]);
  });

  it('uno cerrado ya no se cierra, pero se puede corregir, anular y autorizar', () => {
    const cerrado = { ...base, fechaFinDeProteccion: '2026-08-01' };
    expect(accionesDeProteccion(cerrado)).toEqual({ corregir: true, anular: true, cerrar: false, autorizar: true });
    expect(estadoDeProteccion(cerrado).tono).toBe('tierra');
  });

  it('un registro abierto se puede cerrar', () => {
    expect(estadoDeProteccion(base).texto).toBe('Abierto');
    expect(accionesDeProteccion(base).cerrar).toBe(true);
  });
});

describe('los datos que se muestran', () => {
  it('solo hay fechas y, si existe, la autorización', () => {
    expect(detallesDeProteccion(base).map((d) => d.etiqueta)).toEqual([
      'Aviso a la empresa',
      'Certificación médica presentada',
      'Parto probable',
      'Parto real',
      'Fin de la lactancia',
    ]);
    const autorizado = {
      ...base,
      autorizacion: {
        juzgado: 'Juzgado Tercero de Trabajo',
        expediente: '123-2026',
        fechaDeAutorizacion: '2026-05-01',
      },
    };
    expect(detallesDeProteccion(autorizado).at(-2)?.valor).toContain('123-2026');
  });
});
