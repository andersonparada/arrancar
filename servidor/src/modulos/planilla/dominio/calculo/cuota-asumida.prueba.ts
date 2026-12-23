import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_SUELDO,
  asignadoDe,
  entradaDeEjemplo,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { descuento } from './embargos.soporte.js';
import { recalcularDependientes } from './recalculo.js';
import { ajustarLinea } from '../ajuste-de-linea.js';
import { CuotaLaboralSobreLaLegal } from '../errores-de-planilla.js';

/* §37.18, decisión 5: cuota asumida = cuota legal − cuota descontada; bajada a mano, la línea se recalcula y no desaparece. */

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

const par = ['condonacion_de_deuda', 'condonacion_aplicada'].map((conceptoId) =>
  novedadDe({ fecha: '2026-03-20', clase: 'monto', conceptoId, cantidad: null, monto: '1000.00' }),
);

const entrada = entradaDeEjemplo({
  tramos: [tramoDe(MARZO, { ...CONDICION_DE_SUELDO, salarioBase: 300_000 }, [asignadoDe('sueldo_ordinario')])],
  novedades: par,
});

describe('la cuota laboral bajada a mano en una ordinaria con condonación', () => {
  it('deja la diferencia como cuota asumida', () => {
    const lineas = reciboDe(entrada).lineas.map((linea) =>
      linea.naturaleza === 'igss_laboral' ? { ...linea, monto: 10_000, origen: 'ajuste_manual' as const } : linea,
    );

    const recalculo = recalcularDependientes(entrada, lineas);

    const asumida = recalculo.lineas.filter((linea) => linea.naturaleza === 'igss_laboral_asumida');
    expect(asumida.map((linea) => linea.monto)).toEqual([9_320]);
  });

  it('el embargo se mide con la cuota descontada: lo que asume el patrono no lo baja', () => {
    const conEmbargo = { ...entrada, descuentos: [descuento({ id: 'embargo-1', cuota: 500_000 })] };
    const lineas = reciboDe(conEmbargo).lineas.map((linea) =>
      linea.naturaleza === 'igss_laboral' ? { ...linea, monto: 10_000, origen: 'ajuste_manual' as const } : linea,
    );

    const recalculo = recalcularDependientes(conEmbargo, lineas);

    const embargo = recalculo.lineas.find((linea) => linea.descuentoProgramadoId === 'embargo-1');
    expect(embargo?.monto).toBe(Math.round((300_000 - 10_000) * 0.35));
  });
});

describe('E4: la cuota asumida en todos los recibos, también sin condonación', () => {
  const sinPar = { ...entrada, novedades: [] };
  const conCuota = (monto: number) =>
    reciboDe(sinPar).lineas.map((linea) =>
      linea.naturaleza === 'igss_laboral' ? { ...linea, monto, origen: 'ajuste_manual' as const } : linea,
    );

  it('lo bajado a mano lo asume la empresa y el aporte se declara completo', () => {
    const recalculo = recalcularDependientes(sinPar, conCuota(10_000));

    const asumida = recalculo.lineas.find((linea) => linea.naturaleza === 'igss_laboral_asumida');
    expect(asumida?.monto).toBe(recalculo.cuotaLaboralLegal! - 10_000);
  });

  it('la cuota legal viaja en el recálculo para rechazar lo que la supere', () => {
    const lineas = conCuota(99_999);
    const cuota = lineas.find((linea) => linea.naturaleza === 'igss_laboral')!;
    const guardadas = lineas.map((linea, i) => ({ ...linea, id: `linea-${i}`, motivoDeAjuste: null }));
    const lineaId = guardadas[lineas.indexOf(cuota)]!.id;
    const ajuste = { lineaId, monto: 100_000, motivo: 'Cuota mayor que la legal' };

    expect(() => ajustarLinea(guardadas, ajuste, (nuevas) => recalcularDependientes(sinPar, nuevas))).toThrow(
      CuotaLaboralSobreLaLegal,
    );
  });
});
