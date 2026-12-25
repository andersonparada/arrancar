import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';
import { cuentaDelDescanso, detallesDelDescanso, totalesDelDescanso, trabajosEnDescanso } from './trabajo-en-descanso';

const linea = (id: string, cambios: Partial<LineaDeRecibo> = {}) =>
  ({
    id,
    codigo: 'TRAB_DESCANSO',
    cantidad: '8.00',
    valor: '16.2500',
    monto: '195.00',
    motivoDeAjuste: null,
    novedadId: `n-${id}`,
    ...cambios,
  }) as LineaDeRecibo;

const recibo = (persona: string, lineas: LineaDeRecibo[]) => ({ nombreDelTrabajador: persona, lineas }) as Recibo;

const novedad = (id: string, fecha: string) => ({ id, fecha }) as Novedad;

beforeEach(() => setActivePinia(createPinia()));

describe('el trabajo en descanso o asueto de una planilla', () => {
  const recibos = [
    recibo('Rosa', [linea('a'), linea('otra', { codigo: 'SAL_ORD' })]),
    recibo('Ana', [linea('b')]),
    recibo('Juan', [linea('c', { cantidad: '5.00', monto: '121.88' })]),
  ];
  const trabajos = trabajosEnDescanso(recibos, [
    novedad('n-a', '2027-02-14'),
    novedad('n-b', '2027-02-14'),
    novedad('n-c', '2027-02-07'),
  ]);

  it('lista solo las líneas con recargo, por fecha y por nombre', () => {
    expect(trabajos.map((t) => [t.persona, t.fecha])).toEqual([
      ['Juan', '2027-02-07'],
      ['Ana', '2027-02-14'],
      ['Rosa', '2027-02-14'],
    ]);
  });

  it('saca el recargo de lo que calculó el servidor (casos 29: Q195.00 y Q121.88)', () => {
    expect(trabajos[1]!.recargo).toBe(65);
    expect(trabajos[0]!.recargo).toBe(40.63);
    expect(totalesDelDescanso(trabajos)).toEqual({ total: 511.88, recargo: 170.63 });
  });

  it('dice las horas, el precio y el recargo, y el día en el detalle del recibo', () => {
    expect(cuentaDelDescanso(trabajos[1]!)).toContain('8 h a');
    expect(cuentaDelDescanso(trabajos[1]!)).toContain('de recargo');
    expect(detallesDelDescanso(trabajos).b).toContain('trabajado el');
  });

  it('no inventa el recargo de una línea ajustada a mano ni la fecha que no se ve', () => {
    const [ajustada] = trabajosEnDescanso([recibo('Ana', [linea('x', { motivoDeAjuste: 'Acordado' })])], []);

    expect(ajustada!.recargo).toBeNull();
    expect(ajustada!.fecha).toBeNull();
    expect(cuentaDelDescanso(ajustada!)).not.toContain('recargo');
    expect(totalesDelDescanso([ajustada!]).recargo).toBeNull();
  });

  it('sin montos dice solo las horas', () => {
    const [sinMontos] = trabajosEnDescanso([recibo('Ana', [linea('x', { valor: null, monto: null })])], []);

    expect(cuentaDelDescanso(sinMontos!)).toBe('8 h');
  });

  it('de una línea sin precio con monto visible no adivina el precio ni el recargo', () => {
    const [sinPrecio] = trabajosEnDescanso([recibo('Ana', [linea('x', { valor: null })])], []);

    expect(cuentaDelDescanso(sinPrecio!)).toBe('8 h');
    expect(totalesDelDescanso([sinPrecio!])).toEqual({ total: 195, recargo: null });
  });
});
