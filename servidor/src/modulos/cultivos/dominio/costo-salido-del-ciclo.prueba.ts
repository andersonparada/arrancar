import { describe, expect, it } from 'vitest';
import { ORIGENES_DE_COSTO } from '../infraestructura/persistencia/costos-del-ciclo.tablas.js';
import { causasDeCostoSalido, CLASES_DE_ORIGEN, SaldoInicialConCostoSalido } from './costo-salido-del-ciclo.js';

const fila = (origen: string, montoCentavos: number) => ({ origen, montoCentavos });

describe('costo salido del ciclo', () => {
  it('clasifica cada origen del auxiliar', () => {
    expect(Object.keys(CLASES_DE_ORIGEN).sort()).toEqual([...ORIGENES_DE_COSTO].sort());
  });

  it('los cargos y lo que se anuló o reabrió no son costo salido', () => {
    const filas = [
      fila('jornales', 100),
      fila('cosecha', -500),
      fila('cosecha', 500),
      fila('traslado_entre_ciclos', -1),
    ];

    expect(causasDeCostoSalido({ filas, enDivisionVigente: false })).toEqual([]);
  });

  it('cada origen de salida por separado, y la división vigente aunque haya pasado Q0.00', () => {
    const filas = [
      fila('perdida', -100),
      fila('cosecha', -500),
      fila('liquidacion', 1),
      fila('deterioro_del_ciclo', -1),
    ];

    expect(causasDeCostoSalido({ filas, enDivisionVigente: true })).toEqual([
      'cosecha',
      'perdida',
      'cierre',
      'division',
    ]);
    expect(causasDeCostoSalido({ filas: [], enDivisionVigente: true })).toEqual(['division']);
  });

  it('el texto dice qué hacer: nacido de una división, salida de costo o dividido', () => {
    const nacido = new SaldoInicialConCostoSalido(['cosecha', 'division'], true);
    const salida = new SaldoInicialConCostoSalido(['cosecha', 'perdida', 'division'], false);
    const dividido = new SaldoInicialConCostoSalido(['division'], false);

    expect(nacido.message).toMatch(/^Este ciclo nació de una división/);
    expect(salida.message).toMatch(/^Ya salió costo de este ciclo \(cosecha, pérdida\)\./);
    expect(dividido.message).toMatch(/^Este ciclo ya se dividió/);
    expect(salida.detalles).toEqual({ causas: ['cosecha', 'perdida', 'division'] });
  });
});
