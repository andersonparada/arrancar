import { describe, expect, it } from 'vitest';
import { CATALOGO, conceptoDe, novedadDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import type { DatosDeCuotasDeFiniquito } from './cuotas-de-finiquito.js';
import { lineaDeNovedadDeMonto, reciboDeFiniquito } from './recibo-de-finiquito.js';

const CUOTAS: DatosDeCuotasDeFiniquito = {
  afiliadoIgss: false,
  empresa: { estadoDeInscripcion: 'inscrita', aplicaIntecap: true },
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
