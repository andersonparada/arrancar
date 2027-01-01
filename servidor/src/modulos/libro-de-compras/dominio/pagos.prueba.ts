import { describe, expect, it } from 'vitest';
import { avisoDeBancarizacion, type EntradaDeCompraPagada } from './bancarizacion-de-compra-pagada.js';
import {
  exigirPagoPosible,
  montoCorregido,
  montoDelPago,
  situacionDePago,
  type DocumentoPagable,
} from './calculo-de-pago.js';
import { pendienteDelAnio } from './cierre-de-compras-pagadas.js';
import { destinosOfrecidos } from './destinos-de-documento.js';
import type { DatosDelPago } from './solicitud-de-pago.js';

const documento: DocumentoPagable = {
  ...{ id: 'd', proveedorId: 'p', nombreEmisor: 'El Quiroa', serie: 'A', numero: '1' },
  ...{ fechaEmision: '2026-03-10', moneda: 'GTQ', anulado: false, periodo: '2026-03-01' },
  ...{ total: 1_120_000, totalConNotas: 1_120_000, saldo: 1_052_000 },
  retenciones: { iva: 18_000, isr: 50_000 },
};

const datos: DatosDelPago = {
  ...{ forma: 'efectivo', fecha: null, movimientoBancarioId: null, sinRetener: [] },
  ...{ tratoDeLaRetencion: null, medioDelTercero: null, observacion: null },
};

const contexto = { hoy: '2026-03-20', tipoDePersona: null };

describe('el monto de un pago', () => {
  it('es lo que falta por pagar', () => {
    expect(montoDelPago(documento, datos)).toEqual({
      monto: 1_052_000,
      retencionNoPracticada: 0,
      tratoDeLaRetencion: null,
    });
  });

  it('suma solo las retenciones que no se practicaron y pide quién las paga', () => {
    expect(() => montoDelPago(documento, { ...datos, sinRetener: ['isr'] })).toThrow('quién paga');

    const pago = montoDelPago(documento, { ...datos, sinRetener: ['iva'], tratoDeLaRetencion: 'absorbida' });

    expect(pago).toMatchObject({ monto: 1_070_000, retencionNoPracticada: 18_000 });
  });

  it('no paga lo anulado ni lo que ya está saldado', () => {
    expect(() => montoDelPago({ ...documento, saldo: 0 }, datos)).toThrow('nada pendiente');
    expect(() => montoDelPago({ ...documento, anulado: true }, datos)).toThrow('nada pendiente');
  });
});

describe('el monto de un pago corregido', () => {
  const original = { monto: 1_120_000, retencionNoPracticada: 0, tratoDeLaRetencion: null };

  it('es lo que se entregó, aunque una nota haya bajado el saldo o la factura esté anulada', () => {
    expect(montoCorregido({ ...documento, saldo: -50_000, anulado: true }, original, datos)).toEqual(original);
  });

  it('solo cambia con las retenciones que se digan como no practicadas', () => {
    const conIva = { monto: 1_070_000, retencionNoPracticada: 18_000, tratoDeLaRetencion: 'absorbida' as const };

    expect(montoCorregido(documento, conIva, datos).monto).toBe(1_052_000);
    const nuevo = { ...datos, sinRetener: ['isr' as const], tratoDeLaRetencion: 'por_cobrar' as const };
    expect(montoCorregido(documento, conIva, nuevo)).toMatchObject({ monto: 1_102_000 });
  });
});

describe('cuándo se puede anotar un pago', () => {
  it('sin fecha vale la de la factura y no admite una futura', () => {
    expect(exigirPagoPosible(documento, datos, contexto)).toBe('2026-03-10');
    expect(() => exigirPagoPosible(documento, { ...datos, fecha: '2026-03-21' }, contexto)).toThrow('posterior a hoy');
  });

  it('en otra moneda y otro día solo queda «No sé todavía»', () => {
    const enDolares = { ...documento, moneda: 'USD' };
    const otroDia = { ...datos, fecha: '2026-03-12' };
    expect(() => exigirPagoPosible(enDolares, otroDia, contexto)).toThrow('tipo de cambio');
    expect(exigirPagoPosible(enDolares, { ...otroDia, forma: 'por_aclarar' }, contexto)).toBe('2026-03-12');
  });

  it('el dinero del dueño pide saber si la empresa es de una persona o una sociedad', () => {
    expect(() => exigirPagoPosible(documento, { ...datos, forma: 'propietario' }, contexto)).toThrow('sociedad');
  });
});

describe('el estado de pago', () => {
  it('distingue pagada, sin pagar, por aclarar y lo que debe el proveedor', () => {
    expect(situacionDePago({ saldo: 0, porAclarar: false })).toBe('pagada');
    expect(situacionDePago({ saldo: 1, porAclarar: false })).toBe('sin_pagar');
    expect(situacionDePago({ saldo: 0, porAclarar: true })).toBe('por_aclarar');
    expect(situacionDePago({ saldo: -1, porAclarar: false })).toBe('le_deben');
  });
});

describe('la bancarización de una compra ya pagada', () => {
  const entrada: EntradaDeCompraPagada = {
    ...{ forma: 'efectivo', medio: null, pagadoAntes: 0, efectivoAntes: 0, monto: 3_360_000 },
    ...{ umbral: 3_000_000, efecto: { iva: true, isr: true } },
  };

  it('desde el límite en efectivo avisa y marca el pago', () => {
    const { aviso, sinBancarizar } = avisoDeBancarizacion(entrada);
    expect(aviso).toContain('Q33,600.00');
    expect(aviso).toContain('crédito de IVA');
    expect(sinBancarizar).toBe(true);
  });

  it('bajo el límite, o con una empresa que no pierde nada, no dice nada', () => {
    expect(avisoDeBancarizacion({ ...entrada, monto: 2_999_999 }).aviso).toBeNull();
    expect(avisoDeBancarizacion({ ...entrada, efecto: { iva: false, isr: false } }).aviso).toBeNull();
  });

  it('dice qué hacer con la factura que ya quedó con crédito y con las anteriores en efectivo', () => {
    expect(avisoDeBancarizacion(entrada).aviso).toContain('anúlela y regístrela sin crédito');
    const segunda = { ...entrada, monto: 1_200_000, pagadoAntes: 1_800_000, efectivoAntes: 1_800_000 };
    expect(avisoDeBancarizacion(segunda).aviso).toContain('las facturas anteriores');
  });

  it('marca el efectivo desde el límite aunque no haya nada que perder', () => {
    expect(avisoDeBancarizacion({ ...entrada, efecto: { iva: false, isr: false } })).toEqual({
      aviso: null,
      sinBancarizar: true,
    });
  });

  it('solo marca el efectivo: el banco que sigue a efectivo solo avisa', () => {
    const banco = { ...entrada, forma: 'banco' as const, pagadoAntes: 1_800_000, efectivoAntes: 1_800_000 };
    expect(avisoDeBancarizacion(banco)).toMatchObject({ sinBancarizar: false });
    expect(avisoDeBancarizacion(banco).aviso).toContain('antes hubo pagos en efectivo');
    expect(avisoDeBancarizacion({ ...banco, efectivoAntes: 0 }).aviso).toBeNull();
  });
});

describe('el destino «Compras ya pagadas»', () => {
  it('se ofrece solo con la variable de la empresa', () => {
    expect(destinosOfrecidos(new Set(), false)).not.toContain('libro-de-compras');
    expect(destinosOfrecidos(new Set(), true)).toContain('libro-de-compras');
  });
});

describe('los «No sé todavía» al cerrar el año', () => {
  const porAclarar = { cantidad: 1, montoCentavos: 112_000 };

  it('impiden el cierre o piden motivo según la empresa; sin ellos no hay nada', () => {
    expect(pendienteDelAnio(porAclarar, 'impide')[0]).toMatchObject({
      impide: true,
      mensaje: 'No se puede cerrar el año: falta aclarar con qué se pagaron Q1,120.00 en compras.',
    });
    expect(pendienteDelAnio(porAclarar, 'pide_motivo')[0]!.mensaje).toContain('Escriba el motivo');
    expect(pendienteDelAnio({ cantidad: 0, montoCentavos: 0 }, 'impide')).toEqual([]);
  });
});
