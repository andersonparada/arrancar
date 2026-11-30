import { describe, expect, it } from 'vitest';
import { datosDeDescarte, naturalezaValida, type ContextoDelDescarte } from './descarte-de-cheque-anulado.js';
import {
  DatoDeDecisionInvalido,
  FechaDelPagoSustitutoInvalida,
  FechaDePrescripcionInvalida,
  PagoSustitutoRegistradoAqui,
} from './errores-de-cheques-anulados.js';

const contexto: ContextoDelDescarte = { fechaDelInverso: '2026-03-10', hoy: '2026-11-29', inicio: '2026-02-01' };
const proveedorId = crypto.randomUUID();

describe('naturalezaValida', () => {
  it('acepta las cuatro y rechaza lo demás', () => {
    for (const valor of ['proveedor', 'acreedor_vario', 'remuneracion', 'socio']) {
      expect(naturalezaValida(valor)).toBe(valor);
    }
    expect(() => naturalezaValida(null)).toThrow(DatoDeDecisionInvalido);
    expect(() => naturalezaValida('cliente')).toThrow(DatoDeDecisionInvalido);
  });
});

describe('datosDeDescarte', () => {
  it('no_se_debe usa la fecha del inverso y no pide nada más', () => {
    expect(datosDeDescarte({ causa: 'no_se_debe' }, contexto)).toMatchObject({
      causaDeDescarte: 'no_se_debe',
      fecha: '2026-03-10',
      proveedorId: null,
      naturaleza: null,
      medioDePago: null,
    });
  });

  it('pagada_antes_del_corte pide proveedor y naturaleza y usa la fecha del inverso', () => {
    const datos = datosDeDescarte({ causa: 'pagada_antes_del_corte', proveedorId, naturaleza: 'socio' }, contexto);

    expect(datos).toMatchObject({ proveedorId, naturaleza: 'socio', fecha: '2026-03-10' });
    expect(() => datosDeDescarte({ causa: 'pagada_antes_del_corte', naturaleza: 'socio' }, contexto)).toThrow(
      DatoDeDecisionInvalido,
    );
    expect(() => datosDeDescarte({ causa: 'pagada_antes_del_corte', proveedorId }, contexto)).toThrow(
      DatoDeDecisionInvalido,
    );
  });

  it('prescrita usa la fecha elegida, no antes del inverso ni futura', () => {
    expect(datosDeDescarte({ causa: 'prescrita', fecha: '2026-03-10' }, contexto).fecha).toBe('2026-03-10');
    expect(datosDeDescarte({ causa: 'prescrita', fecha: '2026-11-29' }, contexto).fecha).toBe('2026-11-29');
    expect(() => datosDeDescarte({ causa: 'prescrita', fecha: '2026-03-09' }, contexto)).toThrow(
      FechaDePrescripcionInvalida,
    );
    expect(() => datosDeDescarte({ causa: 'prescrita', fecha: '2026-11-30' }, contexto)).toThrow(
      FechaDePrescripcionInvalida,
    );
    expect(() => datosDeDescarte({ causa: 'prescrita' }, contexto)).toThrow(DatoDeDecisionInvalido);
  });

  it('ya_pagada con cuenta bancaria pide el movimiento y deja la fecha al pago de Bancos', () => {
    const movimientoDePagoId = crypto.randomUUID();
    const datos = datosDeDescarte({ causa: 'ya_pagada', medio: 'cuenta_bancaria', movimientoDePagoId }, contexto);

    expect(datos).toMatchObject({ medioDePago: 'cuenta_bancaria', movimientoDePagoId, fecha: null });
    expect(() => datosDeDescarte({ causa: 'ya_pagada', medio: 'cuenta_bancaria' }, contexto)).toThrow(
      DatoDeDecisionInvalido,
    );
    expect(() => datosDeDescarte({ causa: 'ya_pagada' }, contexto)).toThrow(DatoDeDecisionInvalido);
  });

  it('ya_pagada en efectivo pide módulo, documento y fecha desde el inicio de operaciones', () => {
    const base = {
      causa: 'ya_pagada' as const,
      medio: 'efectivo',
      moduloDelPago: 'caja-chica',
      documentoDelPagoId: crypto.randomUUID(),
    };

    expect(datosDeDescarte({ ...base, fecha: '2026-04-01' }, contexto)).toMatchObject({
      medioDePago: 'efectivo',
      moduloDelPago: 'caja-chica',
      fecha: '2026-04-01',
    });
    expect(() => datosDeDescarte({ ...base, fecha: '2026-01-31' }, contexto)).toThrow(FechaDelPagoSustitutoInvalida);
    expect(() => datosDeDescarte({ ...base, fecha: '2027-01-01' }, contexto)).toThrow(FechaDelPagoSustitutoInvalida);
    expect(() => datosDeDescarte({ ...base }, contexto)).toThrow(DatoDeDecisionInvalido);
  });

  it('un pago registrado en Cuentas por pagar no sirve como pago sustituto en efectivo', () => {
    const pedido = {
      causa: 'ya_pagada' as const,
      medio: 'efectivo',
      moduloDelPago: 'cuentas-por-pagar',
      documentoDelPagoId: crypto.randomUUID(),
      fecha: '2026-04-01',
    };

    expect(() => datosDeDescarte(pedido, contexto)).toThrow(PagoSustitutoRegistradoAqui);
  });
});
