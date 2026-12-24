import { describe, expect, it } from 'vitest';
import type { LineaDePartida } from '../linea-de-partida.js';
import { cargadoPorElOrigen, lineasDesdeElOrigen } from './haber-del-origen.js';
import type { LineaPlanificada } from './plan-de-hecho.js';

const linea = (cuentaId: string, debe: number, resto: Partial<LineaDePartida> = {}) =>
  ({
    ...{ cuentaId, debe, haber: 0, descripcion: 'marca', localidadId: null, departamentoId: null },
    ...resto,
  }) as LineaDePartida;

const deUnAnio = (...lineas: LineaDePartida[]) =>
  cargadoPorElOrigen([{ ejercicio: 2026, fecha: '2026-03-01', lineas }], 'marca');

const planeadas: LineaPlanificada[] = [
  { rol: 'faltantes_de_inventario', llave: 'con_soporte', debe: 700, haber: 0 },
  { rol: 'faltantes_de_inventario', llave: 'sin_soporte', debe: 0, haber: 700, descripcion: 'marca' },
];

const resumen = (lineas: LineaPlanificada[]) => lineas.map((l) => `${l.cuentaId ?? 'destino'} ${l.debe}/${l.haber}`);

describe('el Haber que sale de lo que cargó el documento', () => {
  it('solo cuenta las líneas marcadas y lo que sigue cargado en cada cuenta', () => {
    const cargos = deUnAnio(
      linea('vieja', 500),
      linea('otra', 900, { descripcion: null }),
      linea('nueva', 300),
      linea('saldada', 100),
      linea('saldada', 0, { haber: 100 }),
    );

    expect(cargos.map(({ cuentaId, centavos }) => [cuentaId, centavos])).toEqual([
      ['vieja', 500],
      ['nueva', 300],
    ]);
  });

  it('reparte entre las cuentas sin pasar del saldo ni del monto', () => {
    const cargos = deUnAnio(linea('vieja', 500), linea('nueva', 300));

    expect(resumen(lineasDesdeElOrigen(planeadas, { cargos, destino: 'con' }))).toEqual([
      'destino 700/0',
      'vieja 0/500',
      'nueva 0/200',
    ]);
    expect(resumen(lineasDesdeElOrigen(planeadas, { cargos: cargos.slice(1), destino: 'con' }))).toEqual([
      'destino 300/0',
      'nueva 0/300',
    ]);
  });

  it('lo que ya está en la cuenta de destino no se mueve', () => {
    const cargos = deUnAnio(linea('con', 700));

    expect(lineasDesdeElOrigen(planeadas, { cargos, destino: 'con' })).toEqual([]);
  });
});
