/** CT-ORI-m: en la vuelta de otro ejercicio, la línea de ajustes se reconoce por su rol, no por ser la última. */
import { describe, expect, it } from 'vitest';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { Partida } from '../../../dominio/partida.js';
import { lineasAlReves } from './lineas-al-reves.js';

const linea = (rol: RolDeCuenta, montos: { debe?: number; haber?: number }) => ({
  ...{ rol, llave: null, cuentaId: rol, debe: 0, haber: 0 },
  ...montos,
});

const salida = {
  instantanea: () => ({
    lineas: [
      linea('ajustes_de_ejercicios_anteriores', { debe: 400 }),
      linea('gasto_por_concepto', { debe: 600 }),
      linea('puente_compras_de_activos', { haber: 1_000 }),
    ],
  }),
} as unknown as Partida;

const cuentas = {
  buscarVarias: async (ids: readonly string[]) =>
    ids.map((id) => ({ id: { valor: id }, tipo: id === 'puente_compras_de_activos' ? 'balance' : 'resultados' })),
};

describe('la vuelta de otro ejercicio', () => {
  it('deja en ajustes lo que ya estaba ahí, aunque no sea la última línea', async () => {
    const lineas = await lineasAlReves({ cuentas } as never, { partida: salida, lado: 'debe', conserva: true });

    expect(lineas.map(({ rol, funcion, haber }) => [funcion?.rol ?? rol, haber])).toEqual([
      ['ajustes_de_ejercicios_anteriores', 400],
      ['otros_ingresos', 600],
      ['puente_compras_de_activos', 0],
    ]);
  });
});
