import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PendienteDeLaLabor } from '../../../dominio/dias-de-cuadrilla/costo-estimado.js';
import { CostoEstimadoDeLabores } from './costo-estimado-de-labores.js';

const operador: Operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u', esSuperacceso: false };

/** Jornales de Q128.00 en la misma fecha, con seis días de divisor y Q250.00 de bonificación mensual. */
const jornales = (laborDelDiaId: string, cuantos: number) => ({
  laborDelDiaId,
  fecha: '2026-12-14',
  conSueldo: false,
  cotiza: true,
  salarialCentavos: 12_800 * cuantos,
  aparteCentavos: 0,
  partes: 10_000 * cuantos,
  pendientes: cuantos,
  incompletos: 0,
});

function estimar(filas: (Omit<PendienteDeLaLabor, 'bonificacionMensualCentavos'> & { fecha: string })[]) {
  const ordenadas = [...filas].sort((a, b) => a.laborDelDiaId.localeCompare(b.laborDelDiaId));
  return new CostoEstimadoDeLabores({
    consultas: { pendientes: async () => ordenadas } as never,
    estimado: { reglas: async () => ({ divisorDelSeptimo: 6 }) } as never,
    cifras: { parametro: async () => ({ valor: '250.00' }) } as never,
  });
}

describe('el costo estimado de las labores de una siembra', () => {
  it.each([
    ['a', 'b'],
    ['b', 'a'],
  ])('no cambia con el orden de los id (T=%s, P=%s): solo redondea lo pedido', async (deT, deP) => {
    const caso = estimar([jornales(deT, 2), jornales(deP, 1)]);

    const costo = await caso.ejecutar(operador, {
      localidadId: 'l',
      desde: '2026-12-14',
      hasta: '2026-12-14',
      laboresDelDia: [deT],
    });

    expect(costo).toEqual([
      expect.objectContaining({ laborDelDiaId: deT, salarialCentavos: 29_867, bonificacionCentavos: 1_944 }),
    ]);
  });
});
