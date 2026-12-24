import { describe, expect, it } from 'vitest';
import { CATALOGO, conceptoDe, novedadDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { recalcularCuotasDeFiniquito, type DatosDeCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import { lineaDeNovedadDeMonto, reciboDeFiniquito } from './recibo-de-finiquito.js';

const CUOTAS: DatosDeCuotasDeFiniquito = {
  afiliadoIgss: false,
  empresa: { estadoDeInscripcion: 'inscrita', aplicaIrtra: true, aplicaIntecap: true },
  parametros: { igssLaboralPct: '4.8300', igssPatronalPct: '10.6700', irtraPct: '1.0000', intecapPct: '1.0000' },
  conceptos: CATALOGO,
};

const delSistema = (clave: string, monto: number) => lineaDe(conceptoDe(clave), { monto, origen: 'sistema' });
const descuento = (clave: string, monto: string) =>
  lineaDeNovedadDeMonto(novedadDe({ fecha: '2026-03-01', clase: 'monto', monto }), conceptoDe(clave));
const recibo = (lineas: ReturnType<typeof delSistema>[]) => reciboDeFiniquito({ cuotas: CUOTAS, lineas, avisos: [] });

describe('finiquito: descuentos de la empresa', () => {
  it('un descuento mayor que lo devengado no deja el neto negativo: lo que no cabe queda pendiente', () => {
    const resultado = recibo([delSistema('vacaciones_compensadas', 10_000), descuento('anticipo', '250.00')]);
    const anticipo = resultado.lineas.find(({ naturaleza }) => naturaleza === 'anticipo');

    expect(anticipo).toMatchObject({ monto: 10_000, pendienteNoDescontado: 15_000 });
    expect(resultado.neto).toBe(0);
  });

  it('no se cobra contra el aguinaldo ni el Bono 14', () => {
    const resultado = recibo([
      delSistema('aguinaldo', 50_000),
      delSistema('bono_14', 30_000),
      delSistema('vacaciones_compensadas', 8_000),
      descuento('anticipo', '500.00'),
    ]);
    const anticipo = resultado.lineas.find(({ naturaleza }) => naturaleza === 'anticipo');

    expect(anticipo).toMatchObject({ monto: 8_000, pendienteNoDescontado: 42_000 });
    expect(resultado.neto).toBe(80_000);
  });

  it('un descuento que cabe se cobra completo', () => {
    const resultado = recibo([delSistema('vacaciones_compensadas', 10_000), descuento('anticipo', '40.00')]);
    expect(resultado.lineas.find(({ naturaleza }) => naturaleza === 'anticipo')).toMatchObject({
      monto: 4_000,
      pendienteNoDescontado: 0,
    });
    expect(resultado.neto).toBe(6_000);
  });
});

/**
 * E3, E4 y A5 en el finiquito (decisión 1 de la revisión de PL-8d): la condonación de Q1,000 va en par y la cuota laboral de
 * Q48.30 solo se toma del dinero que cotiza y no es aguinaldo, Bono 14 ni indemnización.
 */
describe('finiquito: condonación, cuota asumida y reintegro', () => {
  const AFILIADO: DatosDeCuotasDeFiniquito = { ...CUOTAS, afiliadoIgss: true };
  const deNovedad = (clave: string, monto: string) => descuento(clave, monto);
  const par = () => [deNovedad('condonacion_de_deuda', '1000.00'), deNovedad('condonacion_aplicada', '1000.00')];
  const conIgss = (lineas: ReturnType<typeof delSistema>[]) =>
    reciboDeFiniquito({ cuotas: AFILIADO, lineas, avisos: [] });
  const de = (resultado: ReturnType<typeof conIgss>, naturaleza: string) =>
    resultado.lineas.find((linea) => linea.naturaleza === naturaleza);
  /** Lo que queda de la cuenta por cobrar del trabajador: lo condonado menos lo que el par abonó. */
  const saldoPorCobrar = (resultado: ReturnType<typeof conIgss>) =>
    100_000 - (de(resultado, 'condonacion_aplicada')?.monto ?? 0);

  it('solo con aguinaldo y Bono 14: nada se descuenta, el patrono asume la cuota y las prestaciones van completas', () => {
    const resultado = conIgss([delSistema('aguinaldo', 50_000), delSistema('bono_14', 30_000), ...par()]);

    expect(de(resultado, 'condonacion_aplicada')).toMatchObject({ monto: 100_000, pendienteNoDescontado: 0 });
    expect(de(resultado, 'igss_laboral')).toMatchObject({ monto: 0, pendienteNoDescontado: 0 });
    expect(de(resultado, 'igss_laboral_asumida')?.monto).toBe(4_830);
    expect(resultado.neto).toBe(80_000);
    expect(saldoPorCobrar(resultado)).toBe(0);
  });

  it('con vacaciones de Q2,000 que no cotizan, la cuota se descuenta completa y no se asume nada', () => {
    const resultado = conIgss([delSistema('vacaciones_compensadas', 200_000), ...par()]);

    expect(de(resultado, 'igss_laboral')?.monto).toBe(4_830);
    expect(de(resultado, 'igss_laboral_asumida')).toBeUndefined();
    expect(resultado.neto).toBe(195_170);
  });

  it('el reintegro sale completo y no da dinero para otro descuento', () => {
    const resultado = conIgss([deNovedad('reintegro_de_descuento', '300.00'), deNovedad('anticipo', '300.00')]);

    expect(de(resultado, 'reintegro_de_descuento')?.monto).toBe(30_000);
    expect(de(resultado, 'anticipo')).toMatchObject({ monto: 0, pendienteNoDescontado: 30_000 });
    expect(resultado.neto).toBe(30_000);
  });

  it('sin condonación, la cuota que no cabe también la asume el patrono', () => {
    const extra = lineaDe(conceptoDe('sueldo_ordinario'), { monto: 1_000, origen: 'sistema' });
    const enEspecie = lineaDe(conceptoDe('indemnizacion'), { monto: 50_000, origen: 'sistema' });
    const cotiza = { ...enEspecie, afectaciones: { ...enEspecie.afectaciones, afectaSeguridadSocial: true } };

    const resultado = conIgss([extra, cotiza]);

    const cuota = de(resultado, 'igss_laboral')!;
    expect(cuota.monto).toBe(1_000);
    expect(cuota.monto + de(resultado, 'igss_laboral_asumida')!.monto).toBe(2_463);
  });

  it('tras un ajuste manual de otra línea, el recálculo vuelve a repartir la cuota', () => {
    const inicial = conIgss([delSistema('vacaciones_compensadas', 200_000), ...par()]);
    const ajustadas = inicial.lineas.map((linea) =>
      linea.naturaleza === 'vacaciones_compensadas'
        ? { ...linea, monto: 2_000, origen: 'ajuste_manual' as const }
        : linea,
    );

    const { lineas } = recalcularCuotasDeFiniquito(AFILIADO, ajustadas);

    const montos = (naturaleza: string) => lineas.filter((l) => l.naturaleza === naturaleza).map((l) => l.monto);
    expect(montos('igss_laboral')).toEqual([2_000]);
    expect(montos('igss_laboral_asumida')).toEqual([2_830]);
    expect(montos('condonacion_aplicada')).toEqual([100_000]);
  });
});
