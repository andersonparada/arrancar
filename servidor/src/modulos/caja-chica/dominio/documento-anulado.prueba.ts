import { describe, expect, it } from 'vitest';
import type { Comprobante } from './comprobantes.js';
import {
  aReemplazo,
  aSalida,
  estaPorResolver,
  exigirPendiente,
  exigirEnDisputa,
  exigirParaDisputa,
  SEGUIMIENTO_POR_RESOLVER,
  sinRespaldoFiscal,
  type SeguimientoDelDocumento,
} from './documento-anulado.js';

const comprobante = (seguimiento: SeguimientoDelDocumento | null): Comprobante =>
  ({
    id: 'c1',
    estado: 'vigente',
    fecha: '2026-10-31',
    montoCentavos: 30_000,
    motivoDocumentoAnulado: seguimiento ? 'Anulada por el emisor' : null,
    seguimiento,
    documento: { fechaEmision: '2026-10-31' },
  }) as Comprobante;

const resuelto = (cambios: Partial<SeguimientoDelDocumento>): SeguimientoDelDocumento => ({
  ...SEGUIMIENTO_POR_RESOLVER,
  situacion: 'resuelto',
  ...cambios,
});

describe('qué documentos están pendientes y cuáles quedaron sin respaldo', () => {
  it('por resolver y en disputa están pendientes; resuelto, no', () => {
    expect(estaPorResolver(comprobante(null))).toBe(false);
    expect(estaPorResolver(comprobante(SEGUIMIENTO_POR_RESOLVER))).toBe(true);
    expect(estaPorResolver(comprobante({ ...SEGUIMIENTO_POR_RESOLVER, situacion: 'en_disputa' }))).toBe(true);
    expect(estaPorResolver(comprobante(resuelto({ salida: 'cobro' })))).toBe(false);
  });

  it('sin respaldo fiscal es todo documento anulado salvo el reemplazado', () => {
    expect(sinRespaldoFiscal(comprobante(null))).toBe(false);
    expect(sinRespaldoFiscal(comprobante(SEGUIMIENTO_POR_RESOLVER))).toBe(true);
    expect(sinRespaldoFiscal(comprobante(resuelto({ salida: 'sin_recuperacion' })))).toBe(true);
    expect(sinRespaldoFiscal(comprobante(resuelto({ salida: 'reemplazo' })))).toBe(false);
  });
});

describe('las transiciones', () => {
  it('a disputa solo desde por resolver; retirarla, solo desde disputa', () => {
    const enDisputa = { ...SEGUIMIENTO_POR_RESOLVER, situacion: 'en_disputa' } as const;

    expect(exigirParaDisputa(comprobante(SEGUIMIENTO_POR_RESOLVER))).toBe(SEGUIMIENTO_POR_RESOLVER);
    expect(() => exigirParaDisputa(comprobante(enDisputa))).toThrow('ya está en disputa');
    expect(exigirEnDisputa(comprobante(enDisputa))).toBe(enDisputa);
    expect(() => exigirEnDisputa(comprobante(SEGUIMIENTO_POR_RESOLVER))).toThrow('no está en disputa');
    expect(() => exigirParaDisputa(comprobante(resuelto({ salida: 'cobro' })))).toThrow('ya se resolvió');
  });

  it('lo resuelto no se vuelve a resolver y lo que no tiene documento anulado tampoco', () => {
    expect(() => exigirPendiente(comprobante(resuelto({ salida: 'cobro' })))).toThrow('ya se resolvió');
    expect(() => exigirPendiente(comprobante(null))).toThrow('no tiene un documento anulado');
    expect(() => exigirPendiente({ ...comprobante(SEGUIMIENTO_POR_RESOLVER), estado: 'anulado' })).toThrow();
  });

  it('sin recuperación no lleva monto ni destino; la devolución y el cobro los piden y no pasan de lo gastado', () => {
    const base = comprobante(SEGUIMIENTO_POR_RESOLVER);

    expect(aSalida(base, { salida: 'sin_recuperacion', motivo: 'Se pierde' })).toMatchObject({
      situacion: 'resuelto',
      montoCentavos: null,
      destino: null,
    });
    expect(() => aSalida(base, { salida: 'sin_recuperacion', motivo: 'x', montoCentavos: 100 })).toThrow('no lleva');
    expect(() => aSalida(base, { salida: 'devolucion', motivo: 'x' })).toThrow('piden el monto');
    expect(() => aSalida(base, { salida: 'cobro', motivo: 'x', montoCentavos: 0, destino: 'custodio' })).toThrow();
    expect(() => aSalida(base, { salida: 'cobro', motivo: 'x', montoCentavos: 30_001, destino: 'custodio' })).toThrow(
      'no puede pasar de lo gastado',
    );
    expect(aSalida(base, { salida: 'cobro', motivo: 'x', montoCentavos: 30_000, destino: 'custodio' })).toMatchObject({
      salida: 'cobro',
      montoCentavos: 30_000,
      destino: 'custodio',
    });
  });

  it('el reemplazo guarda la factura anulada y cierra la disputa', () => {
    const enDisputa = { ...SEGUIMIENTO_POR_RESOLVER, situacion: 'en_disputa' } as const;

    expect(aReemplazo(comprobante(enDisputa), { motivo: 'FEL nueva', documentoAnuladoId: 'doc-1' })).toMatchObject({
      situacion: 'resuelto',
      salida: 'reemplazo',
      documentoAnuladoId: 'doc-1',
      disputa: null,
    });
  });
});
