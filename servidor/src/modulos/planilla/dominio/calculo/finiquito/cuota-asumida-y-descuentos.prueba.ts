import { describe, expect, it } from 'vitest';
import { recalcularCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import { CUOTAS, comun, datosDe, deId, delSistema, deuda } from './descuentos-de-finiquito.soporte.js';
import { reciboDeFiniquito } from './recibo-de-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';
import type { LineaCalculada, ReciboCalculado } from '../salida.js';

/* §37.19, 1: la cuota que asume el patrono no rebaja lo que cobra el embargo ni lo disponible para un anticipo. */

const AFILIADA = { ...CUOTAS, afiliadoIgss: true };

const par = (monto: number) =>
  ['condonacion_de_deuda', 'condonacion_aplicada'].map((clave): LineaCalculada => ({
    ...delSistema(clave, monto),
    origen: 'novedad',
  }));

const con = (lineas: LineaCalculada[], descuentos: DatosDeDescuentosDelFiniquito) =>
  reciboDeFiniquito({ cuotas: AFILIADA, lineas, avisos: [], descuentos });

const montoDe = (recibo: Pick<ReciboCalculado, 'lineas'>, naturaleza: string) =>
  recibo.lineas.find((linea) => linea.naturaleza === naturaleza)?.monto;

const EMBARGO = () =>
  datosDe([comun('embargo-1', { cuota: 500_000, alcanzaAguinaldoYBono14: true })], {
    parametros: { ...datosDe([]).parametros, embargoComunMaxPct: '50.0000' },
  });

const ANTICIPO = () =>
  datosDe([deuda('anticipo-1', 'anticipo', 500_000)], {
    politica: { saldoDeAnticipos: 'descontar', anticipoContraAguinaldoYBono14: true, limiteDeVoluntariosPct: null },
  });

describe('la cuota asumida de una persona afiliada en el finiquito', () => {
  const lineas = [delSistema('aguinaldo', 500_000), ...par(100_000)];

  it('no baja el embargo que alcanza el aguinaldo', () => {
    const recibo = con(lineas, EMBARGO());

    expect(montoDe(recibo, 'igss_laboral')).toBe(0);
    expect(montoDe(recibo, 'igss_laboral_asumida')).toBe(4_830);
    expect(deId(recibo, 'embargo-1')?.monto).toBe(250_000);
    expect(recibo.neto).toBe(250_000);
  });

  it('no baja lo disponible para un anticipo autorizado contra el aguinaldo', () => {
    expect(deId(con(lineas, ANTICIPO()), 'anticipo-1')?.monto).toBe(500_000);
  });

  it('con salario que cubre parte de la cuota, descuenta esa parte y el patrono asume el resto', () => {
    const recibo = con(
      [delSistema('aguinaldo', 500_000), delSistema('vacaciones_compensadas', 2_000), ...par(100_000)],
      EMBARGO(),
    );

    expect(montoDe(recibo, 'igss_laboral')).toBe(2_000);
    expect(montoDe(recibo, 'igss_laboral_asumida')).toBe(2_830);
    expect(deId(recibo, 'embargo-1')?.monto).toBe(250_000);
  });

  it('sigue igual al recalcular tras un ajuste a mano', () => {
    const calculado = con(lineas, EMBARGO());

    const recalculo = recalcularCuotasDeFiniquito({ ...AFILIADA, descuentos: EMBARGO() }, calculado.lineas);

    expect(montoDe(recalculo, 'igss_laboral')).toBe(0);
    expect(montoDe(recalculo, 'igss_laboral_asumida')).toBe(4_830);
    expect(recalculo.lineas.find((l) => l.descuentoProgramadoId === 'embargo-1')?.monto).toBe(250_000);
  });
});

describe('una línea de ISR en el finiquito', () => {
  const isr = (monto: number): LineaCalculada => ({ ...delSistema('isr', monto), origen: 'ajuste_manual' });

  it('se toma solo de lo salarial que queda tras la cuota; lo demás queda pendiente, avisado y sin tocar el embargo', () => {
    const recibo = con(
      [delSistema('aguinaldo', 500_000), delSistema('vacaciones_compensadas', 10_000), ...par(10_000), isr(20_000)],
      EMBARGO(),
    );

    const linea = recibo.lineas.find((l) => l.naturaleza === 'isr');
    expect(montoDe(recibo, 'igss_laboral')).toBe(483);
    expect(linea).toMatchObject({ monto: 9_517, pendienteNoDescontado: 10_483 });
    expect(recibo.avisos.map(({ codigo }) => codigo)).toContain('isr_sin_descontar_en_la_liquidacion');
    expect(deId(recibo, 'embargo-1')?.monto).toBe(250_000);
  });
});
