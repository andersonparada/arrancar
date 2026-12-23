import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  edicionDeAccionAbierta,
  erroresDeAccion,
  resumenDeAccion,
  type EdicionDeAccion,
} from './acciones-de-retencion';
import { retencionRecibida } from './retenciones.soporte';

beforeEach(() => setActivePinia(createPinia()));

const retencion = retencionRecibida({ monto: '150.00', base: '1000.00', periodoDeAplicacion: '2026-11-01' });
const con = (cambios: Partial<EdicionDeAccion>): EdicionDeAccion => ({
  ...edicionDeAccionAbierta(retencion, 'ajustar'),
  motivo: 'El cliente retuvo menos',
  ...cambios,
});

describe('abrir la ventana', () => {
  it('empieza con el monto y el período que la retención ya tiene', () => {
    expect(edicionDeAccionAbierta(retencion, 'periodo')).toMatchObject({
      accion: 'periodo',
      monto: '150.00',
      periodo: '2026-11',
      motivo: '',
    });
  });
});

describe('errores antes de enviar', () => {
  it('toda acción pide el motivo y lo limita a 300 letras', () => {
    expect(erroresDeAccion(con({ accion: 'anular', motivo: ' ' })).motivo).toContain('motivo');
    expect(erroresDeAccion(con({ accion: 'anular', motivo: 'x'.repeat(301) })).motivo).toContain('300');
    expect(erroresDeAccion(con({ accion: 'anular' }))).toEqual({});
  });

  it('el monto nuevo va entre cero y la base, y debe ser distinto', () => {
    expect(erroresDeAccion(con({ monto: '100.00' }))).toEqual({});
    expect(erroresDeAccion(con({ monto: '0' }))).toEqual({});
    expect(erroresDeAccion(con({ monto: 'abc' })).monto).toContain('150.00');
    expect(erroresDeAccion(con({ monto: '1000.01' })).monto).toContain('base');
    expect(erroresDeAccion(con({ monto: '150' })).monto).toContain('mismo');
  });

  it('el período nuevo debe ser otro mes', () => {
    expect(erroresDeAccion(con({ accion: 'periodo', periodo: '2026-11' })).periodo).toContain('distinto');
    expect(erroresDeAccion(con({ accion: 'periodo', periodo: '2026-10' }))).toEqual({});
  });

  it('el monto solo se revisa al ajustar', () => {
    expect(erroresDeAccion(con({ accion: 'anular', monto: 'abc' }))).toEqual({});
  });
});

describe('resumen de lo que va a pasar', () => {
  it('cada acción dice su efecto', () => {
    expect(resumenDeAccion(con({ monto: '100.00' }))).toContain('Pasará a');
    expect(resumenDeAccion(con({ accion: 'periodo' }))).toContain('todavía no se resta');
    const conPapel = { ...con({ accion: 'periodo' }), retencion: retencionRecibida({ constanciaId: 'k1' }) };
    expect(resumenDeAccion(conPapel)).toContain('Noviembre de 2026');
    expect(resumenDeAccion(con({ accion: 'anular' }))).toContain('Dejará de contar');
    expect(resumenDeAccion({ ...con({}), retencion: null })).toBe('');
  });
});
