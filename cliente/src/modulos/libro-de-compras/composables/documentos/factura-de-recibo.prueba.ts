import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DteRecibido } from '../../servicios/dte-recibidos.api';
import {
  dtesQueCalzan,
  edicionDesdeDte,
  edicionVacia,
  erroresDeLaFactura,
  OPCIONES_DE_TIPO_DE_FACTURA,
  resumenDeLaFactura,
  solicitudDeFactura,
} from './factura-de-recibo';

const recibo = { nitEmisor: '7700010-2', totales: { total: '560.00' } } as Parameters<typeof edicionVacia>[0];

const dte = (cambios: Partial<DteRecibido> = {}) =>
  ({
    ...{ tipoDte: 'FACT', serie: 'A', numero: '10', autorizacionFel: 'abc', fechaEmision: '2026-12-10' },
    ...{ nitEmisor: '77000102', nombreEmisor: 'El Surco', total: '560.00', estadoSat: 'vigente' },
    ...cambios,
  }) as DteRecibido;

beforeEach(() => setActivePinia(createPinia()));

describe('facturas de la SAT que pueden ser la del recibo', () => {
  it('pide el mismo total y emisor, vigente y que sea factura', () => {
    const otras = [
      dte({ total: '560.01' }),
      dte({ nitEmisor: '1' }),
      dte({ estadoSat: 'anulado' }),
      dte({ tipoDte: 'NCRE' }),
    ];
    expect(dtesQueCalzan(recibo, [dte(), ...otras])).toEqual([dte()]);
  });

  it('sin NIT en el recibo solo mira el total', () => {
    expect(dtesQueCalzan({ ...recibo, nitEmisor: null }, [dte({ nitEmisor: '1' })])).toHaveLength(1);
  });
});

describe('lo que se escribe de la factura', () => {
  it('una fecha de factura futura se dice en su campo (QA-21)', () => {
    const edicion = { ...edicionVacia(recibo), fechaEmision: '2027-01-15' };
    expect(erroresDeLaFactura(edicion, '2026-12-29').fechaEmision).toBe('La fecha de la factura no puede ser futura.');
  });

  it('dice qué falta', () => {
    expect(Object.keys(erroresDeLaFactura(edicionVacia(recibo)))).toEqual([
      'numero',
      'autorizacionFel',
      'fechaEmision',
    ]);
  });

  it('al escoger una de la SAT queda completa y arma la solicitud', () => {
    const edicion = edicionDesdeDte(edicionVacia(recibo), dte());
    expect(erroresDeLaFactura(edicion)).toEqual({});
    expect(solicitudDeFactura({ ...edicion, periodo: '2026-12' }, {}, false)).toMatchObject({
      tipo: 'factura',
      periodo: '2026-12-01',
      fechaRecepcion: null,
      datosFiscalesDelProveedor: null,
    });
  });

  it('no ofrece notas, recibos ni regímenes derogados', () => {
    const codigos = OPCIONES_DE_TIPO_DE_FACTURA.map(({ valor }) => valor);
    expect(codigos).toContain('FPEQ');
    expect(codigos).not.toContain('NCRE');
    expect(codigos).not.toContain('FAPE');
    expect(codigos).not.toContain('FESP');
  });
});

describe('resumen antes de confirmar', () => {
  const documento = { periodo: '2026-12-01', muestraEnReportesSat: true };
  const sinNada = { total: '0.00', enBodega: '0.00', yaUsado: '0.00', sinRecibir: '0.00', gasto: '0.00' };

  it('nombra solo lo que cambia', () => {
    const lineas = resumenDeLaFactura({
      documento,
      avisos: [],
      rebaja: { ...sinNada, total: '60.00', enBodega: '36.00', yaUsado: '24.00' },
    });
    expect(lineas.join(' ')).toContain('en existencia');
    expect(lineas.join(' ')).not.toContain('por recibir');
    expect(lineas).toHaveLength(3);
  });

  it('avisa que sin crédito solo queda como respaldo', () => {
    const lineas = resumenDeLaFactura({ documento, avisos: [], rebaja: sinNada });
    expect(lineas[0]).toContain('no da crédito fiscal');
  });
});
