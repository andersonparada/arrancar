import { describe, expect, it } from 'vitest';
import type { PeriodosContables } from '../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import {
  InversoEnPeriodoContableCerrado,
  MovimientoEnPeriodoContableCerrado,
} from '../dominio/errores-de-contabilidad.js';
import { cargaConFechaDeInicio } from '../pruebas/dobles-de-carga-inicial.js';
import { MovimientosEnMemoria, PoliticaDeSobregiroFija } from '../pruebas/dobles-de-movimientos.js';
import { ReglasDeLaCuenta } from './reglas-de-la-cuenta.js';

const operador = operadorDePrueba();

const periodosCerradosHasta = (ultimoDiaCerrado: string): PeriodosContables => ({
  estadoDe: async (_operador, fecha) => ({
    abierta: fecha > ultimoDiaCerrado,
    primerDiaAbierto: null,
    definitiva: false,
  }),
});

const reglas = (periodosContables?: PeriodosContables) =>
  new ReglasDeLaCuenta({
    consultas: new MovimientosEnMemoria(),
    politicaDeSobregiro: new PoliticaDeSobregiroFija(true),
    cargaInicial: cargaConFechaDeInicio('2026-01-01'),
    periodosContables,
  });

describe('el período contable en las reglas de la cuenta', () => {
  it('sin Contabilidad (sin respuesta) toda fecha está abierta', async () => {
    expect(await reglas().periodoContableCerrado(operador, '2026-01-10')).toBe(false);
    await expect(reglas().exigirPeriodoContableAbierto(operador, '2026-01-10')).resolves.toBeUndefined();
  });

  it('un mes cerrado no se elimina: se anula', async () => {
    const conContabilidad = reglas(periodosCerradosHasta('2026-01-31'));

    expect(await conContabilidad.periodoContableCerrado(operador, '2026-01-10')).toBe(true);
    await expect(conContabilidad.exigirPeriodoContableAbierto(operador, '2026-01-10')).rejects.toBeInstanceOf(
      MovimientoEnPeriodoContableCerrado,
    );
  });

  it('el inverso de una anulación no cae en un mes cerrado, y el mensaje lo nombra', async () => {
    const conContabilidad = reglas(periodosCerradosHasta('2027-01-31'));

    await expect(conContabilidad.exigirInversoEnPeriodoAbierto(operador, '2027-01-10')).rejects.toThrow(
      new InversoEnPeriodoContableCerrado('2027-01-10').message,
    );
    expect(new InversoEnPeriodoContableCerrado('2027-01-10').message).toBe(
      'Enero de 2027 ya está cerrado en Contabilidad. Use una fecha de un mes abierto.',
    );
    await expect(conContabilidad.exigirInversoEnPeriodoAbierto(operador, '2027-02-01')).resolves.toBeUndefined();
  });

  it('un mes posterior al último cerrado sigue abierto', async () => {
    const conContabilidad = reglas(periodosCerradosHasta('2026-01-31'));

    await expect(conContabilidad.exigirPeriodoContableAbierto(operador, '2026-02-01')).resolves.toBeUndefined();
  });
});
