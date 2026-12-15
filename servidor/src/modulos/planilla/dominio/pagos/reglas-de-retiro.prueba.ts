import { describe, expect, it } from 'vitest';
import type { PagoDePlanilla, RetiroDePlanilla } from './datos-de-pago.js';
import {
  exigirConstancia,
  exigirCustodio,
  exigirEntregable,
  exigirEntregasCompletas,
  exigirLiquidacionCuadrada,
  exigirMontoDeRetiro,
  exigirPagoAnulable,
  exigirQuienPuedeAnularRetiro,
  exigirQuienPuedeDejarFaltante,
  exigirRetiroAbierto,
  exigirRetiroSinPagos,
  exigirSaldoParaRepartir,
  nombreDelCustodio,
  sobranteDelRetiro,
} from './reglas-de-retiro.js';

const retiro = (cambios: Partial<RetiroDePlanilla> = {}): RetiroDePlanilla =>
  ({ estado: 'abierto', montoCentavos: 300000, custodioUsuarioId: 'u1', ...cambios }) as RetiroDePlanilla;

const pago = (cambios: Partial<PagoDePlanilla> = {}): PagoDePlanilla =>
  ({
    estado: 'vigente',
    retiroId: 'ret',
    recibos: [{ reciboId: 'r1', vigente: true, entregadoEn: null }],
    ...cambios,
  }) as PagoDePlanilla;

describe('reglas del retiro de efectivo', () => {
  it('el monto es entero y mayor que cero', () => {
    expect(exigirMontoDeRetiro(100)).toBe(100);
    expect(() => exigirMontoDeRetiro(0)).toThrow();
    expect(() => exigirMontoDeRetiro(10.5)).toThrow();
  });

  it('el custodio es el nombre escrito o el del usuario', () => {
    expect(nombreDelCustodio('  Encargado ', null)).toBe('Encargado');
    expect(nombreDelCustodio(null, 'Ana López')).toBe('Ana López');
    expect(() => nombreDelCustodio(null, null)).toThrow();
  });

  it('solo un retiro abierto admite repartir, liquidar o anular', () => {
    expect(() => exigirRetiroAbierto(retiro())).not.toThrow();
    expect(() => exigirRetiroAbierto(retiro({ estado: 'liquidado' }))).toThrow();
  });

  it('no se reparte más de lo retirado', () => {
    const limite = { repartidoCentavos: 200000, nuevoCentavos: 100000 };

    expect(() => exigirSaldoParaRepartir(retiro(), limite)).not.toThrow();
    expect(() => exigirSaldoParaRepartir(retiro(), { ...limite, nuevoCentavos: 100001 })).toThrow();
    expect(sobranteDelRetiro(retiro(), 250050)).toBe(49950);
  });

  it('anular pide un retiro sin pagos y liquidar, entregas completas', () => {
    expect(() => exigirRetiroSinPagos(0)).not.toThrow();
    expect(() => exigirRetiroSinPagos(1)).toThrow();
    expect(() => exigirEntregasCompletas(0)).not.toThrow();
    expect(() => exigirEntregasCompletas(2)).toThrow();
  });

  it('la liquidación cuadra con el sobrante y el faltante lleva motivo', () => {
    const sinFaltante = { devueltoCentavos: 5000, faltanteCentavos: 0, motivoDeFaltante: null };

    expect(exigirLiquidacionCuadrada(5000, sinFaltante)).toBeNull();
    expect(() => exigirLiquidacionCuadrada(6000, sinFaltante)).toThrow();
    expect(() =>
      exigirLiquidacionCuadrada(5000, { ...sinFaltante, devueltoCentavos: 4000, faltanteCentavos: 1000 }),
    ).toThrow(/motivo/);
    expect(
      exigirLiquidacionCuadrada(5000, {
        devueltoCentavos: 4000,
        faltanteCentavos: 1000,
        motivoDeFaltante: 'Billetes rotos sin cambio',
      }),
    ).toBe('Billetes rotos sin cambio');
  });

  it('solo el custodio entrega y con constancia de firma o huella', () => {
    expect(() => exigirCustodio(retiro(), 'u1')).not.toThrow();
    expect(() => exigirCustodio(retiro(), 'u2')).toThrow();
    expect(exigirConstancia('firma')).toBe('firma');
    expect(() => exigirConstancia('nada')).toThrow();
  });

  it('una entrega se marca una vez, en un pago vigente de retiro', () => {
    expect(() => exigirEntregable(pago(), 'r1')).not.toThrow();
    expect(() => exigirEntregable(pago({ estado: 'anulado' }), 'r1')).toThrow();
    expect(() => exigirEntregable(pago({ retiroId: null }), 'r1')).toThrow();
    expect(() => exigirEntregable(pago(), 'otro')).toThrow();
    const entregado = pago({ recibos: [{ reciboId: 'r1', vigente: true, entregadoEn: new Date() } as never] });
    expect(() => exigirEntregable(entregado, 'r1')).toThrow();
  });

  it('un pago anulado o de un retiro liquidado no se anula', () => {
    expect(() => exigirPagoAnulable(pago(), retiro())).not.toThrow();
    expect(() => exigirPagoAnulable(pago({ estado: 'anulado' }), null)).toThrow();
    expect(() => exigirPagoAnulable(pago(), retiro({ estado: 'liquidado' }))).toThrow();
  });

  it('un faltante exige permiso de anular y que no lo deje el custodio', () => {
    const base = { faltanteCentavos: 1000, puedeAnular: true, esElCustodio: false };
    expect(() => exigirQuienPuedeDejarFaltante(base)).not.toThrow();
    expect(() => exigirQuienPuedeDejarFaltante({ ...base, puedeAnular: false })).toThrow('permiso de anular');
    expect(() => exigirQuienPuedeDejarFaltante({ ...base, esElCustodio: true })).toThrow('custodio');
    expect(() =>
      exigirQuienPuedeDejarFaltante({ faltanteCentavos: 0, puedeAnular: false, esElCustodio: true }),
    ).not.toThrow();
  });

  it('el custodio no anula su propio retiro', () => {
    expect(() => exigirQuienPuedeAnularRetiro({ esElCustodio: false })).not.toThrow();
    expect(() => exigirQuienPuedeAnularRetiro({ esElCustodio: true })).toThrow('custodio');
  });
});
