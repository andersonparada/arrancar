import { describe, expect, it } from 'vitest';
import { recalcularCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import { CUOTAS, comun, datosDe, deId, delSistema, deuda, reciboCon } from './descuentos-de-finiquito.soporte.js';
import { reciboDeFiniquito } from './recibo-de-finiquito.js';
import type { LineaCalculada, ReciboCalculado } from '../salida.js';

/* PL-8d con PL-8f (§37.18, decisiones 4 y 5): el par y el reintegro no alimentan descuentos, y la cuota que no sale la asume el patrono. */

const AFILIADA = { ...CUOTAS, afiliadoIgss: true };

const deNovedad = (clave: string, monto: number): LineaCalculada => ({
  ...delSistema(clave, monto),
  origen: 'novedad',
});

const par = (monto: number) => [deNovedad('condonacion_de_deuda', monto), deNovedad('condonacion_aplicada', monto)];

const lineaDe = (recibo: ReciboCalculado, naturaleza: string) =>
  recibo.lineas.find((linea) => linea.naturaleza === naturaleza);

const conCuota = (lineas: LineaCalculada[]) => reciboDeFiniquito({ cuotas: AFILIADA, lineas, avisos: [] });

describe('el par de la condonación y el reintegro en el finiquito', () => {
  const salario = delSistema('vacaciones_compensadas', 100_000);
  const descuentos = datosDe([deuda('anticipo-1', 'anticipo', 50_000), comun('embargo-1', { cuota: 100_000 })]);
  const sin = reciboCon([salario], descuentos);
  const con = reciboCon([salario, ...par(30_000), deNovedad('reintegro_de_descuento', 10_000)], descuentos);

  it('el anticipo toma como máximo su saldo y el embargo no cambia por el par ni por el reintegro', () => {
    expect(deId(con, 'anticipo-1')?.monto).toBeLessThanOrEqual(50_000);
    expect(deId(con, 'anticipo-1')?.monto).toBe(deId(sin, 'anticipo-1')?.monto);
    expect(deId(con, 'embargo-1')?.monto).toBe(deId(sin, 'embargo-1')?.monto);
  });

  it('el par queda entero y el reintegro se paga completo', () => {
    expect(lineaDe(con, 'condonacion_aplicada')).toMatchObject({ monto: 30_000, pendienteNoDescontado: 0 });
    expect(con.neto).toBe(sin.neto + 10_000);
  });
});

describe('la cuota laboral del finiquito', () => {
  it('no se toma del aguinaldo: lo que no cabe en lo salarial lo asume el patrono', () => {
    const recibo = conCuota([delSistema('aguinaldo', 500_000), ...par(100_000)]);

    expect(lineaDe(recibo, 'igss_laboral')).toMatchObject({ monto: 0, pendienteNoDescontado: 0 });
    expect(lineaDe(recibo, 'igss_laboral_asumida')?.monto).toBe(4_830);
    expect(recibo.neto).toBe(500_000);
  });

  it('si cabe no hay cuota asumida', () => {
    const recibo = conCuota([delSistema('vacaciones_compensadas', 100_000), ...par(20_000)]);

    expect(lineaDe(recibo, 'igss_laboral')?.monto).toBeGreaterThan(0);
    expect(lineaDe(recibo, 'igss_laboral_asumida')).toBeUndefined();
  });

  it('bajada a mano, el patrono asume la diferencia y sigue ahí al recalcular', () => {
    const recibo = conCuota([delSistema('vacaciones_compensadas', 100_000), ...par(20_000)]);
    const legal = lineaDe(recibo, 'igss_laboral')!.monto;
    const ajustadas = recibo.lineas.map((linea) =>
      linea.naturaleza === 'igss_laboral' ? { ...linea, monto: 100, origen: 'ajuste_manual' as const } : linea,
    );

    const primero = recalcularCuotasDeFiniquito(AFILIADA, ajustadas);
    const segundo = recalcularCuotasDeFiniquito(AFILIADA, primero.lineas);

    for (const { lineas } of [primero, segundo]) {
      expect(lineas.filter((linea) => linea.naturaleza === 'igss_laboral_asumida')).toHaveLength(1);
      expect(lineas.find((linea) => linea.naturaleza === 'igss_laboral_asumida')?.monto).toBe(legal - 100);
    }
  });
});
