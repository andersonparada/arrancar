import { describe, expect, it } from 'vitest';
import type { RetencionDelLibro } from './avisos-de-pagos.js';
import { documentoSembrado } from '../pruebas/dobles-de-aplicaciones.js';
import {
  avisosDeRetencionConTarjeta,
  exigirCuentaQueNoEsTarjeta,
  exigirFechaDeConsumo,
  exigirTarjeta,
  retencionDelPago,
} from './pago-con-tarjeta.js';
import { CuentaDelPagoNoEsTarjeta, FechaDeConsumoFutura, UseLaFormaTarjeta } from './errores-de-pago-con-tarjeta.js';

const retencion = (impuesto: 'iva' | 'isr', regla?: string): RetencionDelLibro => ({
  impuesto,
  ...(regla ? { regla } : {}),
  montoCentavos: 5000,
  fecha: '2026-11-10',
  constanciaNumero: null,
});

describe('la cuenta del pago con tarjeta', () => {
  it('la nota de débito de siempre rechaza una tarjeta y admite las demás cuentas', () => {
    expect(() => exigirCuentaQueNoEsTarjeta('tarjeta_de_credito')).toThrow(UseLaFormaTarjeta);
    expect(() => exigirCuentaQueNoEsTarjeta('monetaria')).not.toThrow();
    expect(() => exigirCuentaQueNoEsTarjeta('ahorro')).not.toThrow();
    expect(() => exigirCuentaQueNoEsTarjeta(null)).not.toThrow();
  });

  it('la forma tarjeta rechaza una cuenta de depósito y deja que Bancos rechace la que no ofrece', () => {
    expect(() => exigirTarjeta('monetaria')).toThrow(CuentaDelPagoNoEsTarjeta);
    expect(() => exigirTarjeta('ahorro')).toThrow(CuentaDelPagoNoEsTarjeta);
    expect(() => exigirTarjeta('tarjeta_de_credito')).not.toThrow();
    expect(() => exigirTarjeta(null)).not.toThrow();
  });
});

describe('la fecha del consumo', () => {
  it('es la de hoy o anterior, nunca futura', () => {
    expect(() => exigirFechaDeConsumo('2026-12-02', '2026-12-02')).not.toThrow();
    expect(() => exigirFechaDeConsumo('2026-11-30', '2026-12-02')).not.toThrow();
    expect(() => exigirFechaDeConsumo('2026-12-03', '2026-12-02')).toThrow(FechaDeConsumoFutura);
  });
});

describe('los avisos de retención con tarjeta', () => {
  it('sin retenciones no hay avisos (empresa que no es agente)', () => {
    expect(avisosDeRetencionConTarjeta([])).toEqual([]);
  });

  it('la retención de IVA avisa que la practica el emisor y que no se registre', () => {
    const avisos = avisosDeRetencionConTarjeta([retencion('iva', 'iva_contribuyente_especial')]);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('la retención del IVA de esta factura la practica la operadora de la tarjeta');
    expect(avisos[0]).toContain('No le retenga IVA ni emita constancia por esta factura');
    expect(avisos[0]).toContain('anúlela allí. Consulte a su contador.');
  });

  it('varios cargos con IVA dan un solo aviso de IVA', () => {
    const iva = retencion('iva', 'iva_otro_agente');

    expect(avisosDeRetencionConTarjeta([iva, iva, iva])).toHaveLength(1);
  });

  it('la retención de ISR del régimen opcional simplificado avisa que la tarjeta no descuenta retenciones', () => {
    const avisos = avisosDeRetencionConTarjeta([retencion('isr', 'isr_opcional_simplificado')]);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('La tarjeta no descuenta retenciones');
  });

  it('con las dos, primero el aviso de IVA y después el de ISR', () => {
    const avisos = avisosDeRetencionConTarjeta([
      retencion('isr', 'isr_opcional_simplificado'),
      retencion('iva', 'iva_contribuyente_especial'),
    ]);

    expect(avisos).toHaveLength(2);
    expect(avisos[0]).toContain('retención del IVA');
    expect(avisos[1]).toContain('no descuenta retenciones');
  });

  it('la retención de factura especial es de la empresa: no avisa', () => {
    expect(
      avisosDeRetencionConTarjeta([retencion('iva', 'iva_factura_especial'), retencion('isr', 'isr_factura_especial')]),
    ).toEqual([]);
  });

  it('el pequeño contribuyente (5 %) lleva un texto neutral, no el de IVA (U-5)', () => {
    const avisos = avisosDeRetencionConTarjeta([retencion('iva', 'iva_pequeno_contribuyente')]);

    expect(avisos).toEqual(['Pago con tarjeta: revise con su contador si debe retener el IVA de esta factura.']);
  });

  it('el aviso de ISR dice que la retención sigue siendo de la empresa (U-5)', () => {
    const [aviso] = avisosDeRetencionConTarjeta([retencion('isr', 'isr_opcional_simplificado')]);

    expect(aviso).toContain('el proveedor recibirá el total');
    expect(aviso).toContain('sigue siendo obligación de su empresa');
  });
});

describe('la retención que descuenta el pago', () => {
  const documento = documentoSembrado({ retencionesCentavos: 7000, origen: 'libro_de_compras' });

  it('con tarjeta no descuenta ninguna, ni en el primer pago del cargo', () => {
    expect(retencionDelPago('tarjeta', documento, false)).toBe(0);
  });

  it('las demás formas descuentan la del primer pago y nada después', () => {
    expect(retencionDelPago('cheque', documento, false)).toBe(7000);
    expect(retencionDelPago('cheque', documento, true)).toBe(0);
    expect(retencionDelPago('nota_de_debito', documento, false)).toBe(7000);
  });
});
