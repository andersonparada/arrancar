import { describe, expect, it } from 'vitest';
import { feriadosCalculados } from '../../core/calendario/dominio/feriados-calculados.js';
import { combinarAsuetos } from './asuetos-de-planilla.js';
import type { AsuetoLaboral } from './cifras.js';

const fila = (fecha: string, version: number, efecto: 'agrega' | 'quita'): AsuetoLaboral => ({
  id: `${fecha}/${version}`,
  fecha,
  version,
  efecto,
  nombre: 'Asueto',
  medioDia: false,
  aplicaA: 'todos',
  fuente: 'Decreto de prueba',
});

const asuetosDe = (anio: number, filas: AsuetoLaboral[] = []) => combinarAsuetos(anio, feriadosCalculados(anio), filas);

describe('asuetos que paga la planilla sin disposiciones de ley', () => {
  /** Fija el art. 127 del Código de Trabajo tal como lo calcula el core: si el core cambia, esta lista avisa. */
  it('2026: los fijos, Semana Santa y los medios días, sin el 15 de agosto', () => {
    const lista = asuetosDe(2026).map((asueto) => `${asueto.fecha}${asueto.medioDia ? ' (medio día)' : ''}`);

    expect(lista).toEqual([
      '2026-01-01',
      '2026-04-02',
      '2026-04-03',
      '2026-04-04',
      '2026-05-01',
      '2026-05-10',
      '2026-06-29',
      '2026-09-15',
      '2026-10-20',
      '2026-11-01',
      '2026-12-24 (medio día)',
      '2026-12-25',
      '2026-12-31 (medio día)',
    ]);
  });

  it('el 10 de mayo es solo de las madres y no se traslada; los demás son de todos', () => {
    const delAnio = asuetosDe(2026);

    expect(delAnio.filter((asueto) => asueto.aplicaA === 'madres').map((asueto) => asueto.fecha)).toEqual([
      '2026-05-10',
    ]);
    expect(delAnio.filter((asueto) => asueto.aplicaA === 'todos')).toHaveLength(delAnio.length - 1);
    expect(asuetosDe(2027).find((asueto) => asueto.aplicaA === 'madres')?.fecha).toBe('2027-05-10');
  });

  it('una ley puede cambiar el 10 de mayo con una fila, sin tocar el código', () => {
    const quitado = asuetosDe(2027, [fila('2027-05-10', 1, 'quita')]);
    const paraTodos = asuetosDe(2027, [{ ...fila('2027-05-10', 1, 'agrega'), aplicaA: 'todos' }]);

    expect(quitado.some((asueto) => asueto.fecha === '2027-05-10')).toBe(false);
    expect(paraTodos.find((asueto) => asueto.fecha === '2027-05-10')?.aplicaA).toBe('todos');
  });

  it('todos son de la ley', () => {
    expect(new Set(asuetosDe(2026).map((asueto) => asueto.origen))).toEqual(new Set(['ley']));
  });
});

describe('lo que una ley agrega o quita', () => {
  it('agrega un asueto en una fecha que el core no calcula', () => {
    const asuetos = asuetosDe(2027, [{ ...fila('2027-03-08', 1, 'agrega'), nombre: 'Día de la Mujer' }]);

    expect(asuetos.find((asueto) => asueto.fecha === '2027-03-08')).toMatchObject({
      nombre: 'Día de la Mujer',
      origen: 'asueto_laboral',
    });
    expect(asuetos).toHaveLength(asuetosDe(2027).length + 1);
  });

  it('un quita retira el asueto de esa fecha y de los años siguientes, pero no de los anteriores', () => {
    const filas = [fila('2027-10-20', 1, 'quita')];

    expect(asuetosDe(2026, filas).some((asueto) => asueto.fecha === '2026-10-20')).toBe(true);
    expect(asuetosDe(2027, filas).some((asueto) => asueto.fecha === '2027-10-20')).toBe(false);
    expect(asuetosDe(2030, filas).some((asueto) => asueto.fecha === '2030-10-20')).toBe(false);
  });

  it('un asueto de Semana Santa solo se quita en su propia fecha', () => {
    const filas = [fila('2026-04-04', 1, 'quita')];

    expect(asuetosDe(2026, filas).some((asueto) => asueto.fecha === '2026-04-04')).toBe(false);
    expect(asuetosDe(2026, filas)).toHaveLength(asuetosDe(2026).length - 1);
    expect(asuetosDe(2027, filas)).toHaveLength(asuetosDe(2027).length);
  });

  it('para cada fecha vale la versión mayor: una fila mal cargada se corrige con otra', () => {
    const quitaMalCargada = [
      fila('2027-06-30', 1, 'quita'),
      { ...fila('2027-06-30', 2, 'agrega'), nombre: 'Día del Ejército' },
    ];

    expect(asuetosDe(2027, quitaMalCargada).find((asueto) => asueto.fecha === '2027-06-30')).toMatchObject({
      nombre: 'Día del Ejército',
      origen: 'asueto_laboral',
    });
  });

  it('un agrega corregido por un quita deja de contar', () => {
    const filas = [fila('2027-03-08', 1, 'agrega'), fila('2027-03-08', 2, 'quita')];

    expect(asuetosDe(2027, filas).some((asueto) => asueto.fecha === '2027-03-08')).toBe(false);
  });

  it('un agrega posterior reinstala un asueto quitado antes', () => {
    const filas = [fila('2027-06-30', 1, 'quita'), { ...fila('2029-06-30', 1, 'agrega'), nombre: 'Día del Ejército' }];

    expect(asuetosDe(2028, filas).some((asueto) => asueto.fecha === '2028-06-30')).toBe(false);
    expect(asuetosDe(2029, filas).find((asueto) => asueto.fecha === '2029-06-30')?.origen).toBe('asueto_laboral');
  });
});
