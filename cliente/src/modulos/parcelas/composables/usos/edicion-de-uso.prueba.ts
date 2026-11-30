import { describe, expect, it } from 'vitest';
import type { UsoDeLaParcela } from '../../servicios/usos.api';
import {
  avisosDelPeriodo,
  datosDeUso,
  diaAnterior,
  lineaDeTiempo,
  nombreDelUso,
  resumenDelCambio,
  usoNuevo,
  usoVigente,
} from './edicion-de-uso';

const uso = (parcial: Partial<UsoDeLaParcela>): UsoDeLaParcela => ({
  id: 'u1',
  parcelaId: 'p1',
  uso: 'pastoreo',
  detalle: null,
  desde: '2024-01-01',
  hasta: null,
  licenciaInab: null,
  contratoId: null,
  observaciones: null,
  avisos: [],
  ...parcial,
});
const fecha = (iso: string) => iso.split('-').reverse().join('/');

describe('edición de un uso', () => {
  it('manda lo vacío como nulo', () => {
    const edicion = { ...usoNuevo(), uso: 'bosque' as const, desde: '2025-03-01', detalle: '  ' };
    expect(datosDeUso(edicion)).toEqual({
      uso: 'bosque',
      detalle: null,
      desde: '2025-03-01',
      hasta: null,
      licenciaInab: null,
      observaciones: null,
    });
  });

  it('no inventa un uso: sin elegir viaja nulo para que el servidor lo rechace', () => {
    expect(datosDeUso({ ...usoNuevo(), uso: null }).uso).toBeNull();
  });

  it('manda el detalle de un uso que no es «otro»', () => {
    const edicion = { ...usoNuevo(), uso: 'cultivo_permanente' as const, detalle: 'Café' };
    expect(datosDeUso(edicion).detalle).toBe('Café');
  });

  it('calcula la víspera con cambio de mes y de año, y en bisiesto', () => {
    expect(diaAnterior('2025-03-01')).toBe('2025-02-28');
    expect(diaAnterior('2024-03-01')).toBe('2024-02-29');
    expect(diaAnterior('2025-01-01')).toBe('2024-12-31');
  });

  it('nombra «otro» con su detalle', () => {
    expect(nombreDelUso(uso({ uso: 'otro', detalle: 'Apiario' }))).toBe('Otro: Apiario');
    expect(nombreDelUso(uso({ uso: 'cultivo_anual' }))).toBe('Cultivo anual');
    expect(nombreDelUso(uso({ uso: 'cultivo_permanente', detalle: 'Café' }))).toBe('Cultivo permanente: Café');
  });

  it('ordena del más reciente al más antiguo y halla el vigente', () => {
    const usos = [
      uso({ id: 'a', desde: '2020-01-01', hasta: '2022-12-31' }),
      uso({ id: 'b', desde: '2023-01-01' }),
      uso({ id: 'c', desde: '2018-01-01', hasta: '2019-12-31' }),
    ];
    expect(lineaDeTiempo(usos).map(({ id }) => id)).toEqual(['b', 'a', 'c']);
    expect(usoVigente(usos)?.id).toBe('b');
    expect(usoVigente([usos[0]!])).toBeNull();
  });

  it('avisa que cerrará el vigente solo cuando el nuevo queda abierto y es posterior', () => {
    const vigente = uso({ desde: '2024-01-01' });
    expect(resumenDelCambio(vigente, { desde: '2025-03-01', hasta: '' }, fecha)).toBe(
      'Pastoreo (desde 01/01/2024) se cerrará el 28/02/2025.',
    );
    expect(resumenDelCambio(vigente, { desde: '2025-03-01', hasta: '2025-04-01' }, fecha)).toBeNull();
    expect(resumenDelCambio(vigente, { desde: '2023-03-01', hasta: '' }, fecha)).toBeNull();
    expect(resumenDelCambio(null, { desde: '2025-03-01', hasta: '' }, fecha)).toBeNull();
  });

  it('toma los avisos del período recién abierto', () => {
    const usos = [uso({ uso: 'cultivo_anual', desde: '2025-03-01', avisos: ['Licencia del INAB'] }), uso({})];
    expect(avisosDelPeriodo(usos, { uso: 'cultivo_anual', desde: '2025-03-01' })).toEqual(['Licencia del INAB']);
    expect(avisosDelPeriodo(usos, { uso: 'bosque', desde: '2025-03-01' })).toEqual([]);
  });
});
