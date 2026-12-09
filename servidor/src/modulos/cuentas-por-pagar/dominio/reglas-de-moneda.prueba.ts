import { describe, expect, it } from 'vitest';
import { exigirCargoDisponible } from './aplicacion-manual.js';
import type { DocumentoPorPagar } from './documento-por-pagar.js';
import { exigirReintegroEnQuetzales } from './registro-de-reintegro.js';
import { exigirAjusteEnQuetzales } from './reglas-de-ajuste.js';
import { exigirUnaSolaMoneda } from './reglas-de-contrasena.js';
import { equivalentesEnQuetzales } from './saldo-inicial.js';

const PROVEEDOR = 'proveedor';

function documento(cambios: Partial<DocumentoPorPagar> = {}): DocumentoPorPagar {
  return {
    id: crypto.randomUUID(),
    origen: 'libro_de_compras',
    documentoId: crypto.randomUUID(),
    serie: 'A',
    numero: '1',
    tipo: 'factura',
    proveedorId: PROVEEDOR,
    documentoAfectadoId: null,
    facturaDelSistemaAnterior: false,
    fechaEmision: '2026-03-10',
    totalCentavos: 10000,
    retencionesCentavos: 0,
    moneda: 'GTQ',
    tipoDeCambio: '1',
    fechaDelTipoDeCambio: null,
    totalEnQuetzalesCentavos: 10000,
    retencionesEnQuetzalesCentavos: 0,
    saldoAlInicioCentavos: null,
    retencionesPorPracticarCentavos: null,
    referencia: null,
    tieneActivoFijo: false,
    vencimiento: '2026-04-10',
    estado: 'registrado',
    ingresadoPor: null,
    registradoEn: null,
    registradoPor: null,
    autorizadoEn: null,
    autorizadoPor: null,
    autorizacionPropia: false,
    ...cambios,
  };
}

describe('una contraseña lleva una sola moneda', () => {
  it('deja pasar documentos de la moneda de la contraseña', () => {
    const dolares = [documento({ moneda: 'USD' }), documento({ moneda: 'USD' })];

    expect(() => exigirUnaSolaMoneda(dolares, 'USD')).not.toThrow();
  });

  it('rechaza un documento de otra moneda y dice cuál', () => {
    const mezcla = [documento({ moneda: 'USD' }), documento({ moneda: 'GTQ', serie: 'B', numero: '9' })];

    expect(() => exigirUnaSolaMoneda(mezcla, 'USD')).toThrow(
      expect.objectContaining({
        codigo: 'moneda_distinta_en_la_contrasena',
        detalles: expect.objectContaining({ monedaDelDocumento: 'GTQ', monedaDeLaContrasena: 'USD' }),
      }),
    );
  });
});

describe('una nota rebaja cargos de su misma moneda', () => {
  it('rechaza un cargo en otra moneda', () => {
    const nota = documento({ tipo: 'nota_de_credito', moneda: 'GTQ' });
    const cargo = documento({ moneda: 'USD' });

    expect(() => exigirCargoDisponible(nota, cargo, 0)).toThrow(
      expect.objectContaining({ codigo: 'moneda_distinta_en_la_aplicacion' }),
    );
  });

  it('acepta un cargo de la misma moneda', () => {
    const nota = documento({ tipo: 'nota_de_credito', moneda: 'USD' });

    expect(() => exigirCargoDisponible(nota, documento({ moneda: 'USD' }), 0)).not.toThrow();
  });
});

describe('un reintegro', () => {
  it('en quetzales pasa', () => {
    expect(() => exigirReintegroEnQuetzales(['GTQ', 'GTQ'])).not.toThrow();
  });

  it('con notas de dos monedas se rechaza por mezclar', () => {
    expect(() => exigirReintegroEnQuetzales(['GTQ', 'USD'])).toThrow(
      expect.objectContaining({ codigo: 'monedas_mezcladas_en_el_reintegro' }),
    );
  });

  it('en moneda extranjera espera a una cuenta de esa moneda', () => {
    expect(() => exigirReintegroEnQuetzales(['USD'])).toThrow(
      expect.objectContaining({ codigo: 'reintegro_en_moneda_extranjera_sin_cuenta' }),
    );
  });
});

describe('los equivalentes de un saldo inicial', () => {
  it('pasan a quetzales al tipo del corte', () => {
    const datos = { totalCentavos: 100000, retencionesCentavos: 10000 };

    expect(
      equivalentesEnQuetzales(datos, { moneda: 'USD', tipoDeCambio: '7.5', fechaDelTipoDeCambio: '2025-12-31' }),
    ).toEqual({
      totalEnQuetzalesCentavos: 750000,
      retencionesEnQuetzalesCentavos: 75000,
    });
  });

  it('en quetzales son los mismos montos', () => {
    const datos = { totalCentavos: 100000, retencionesCentavos: 10000 };

    expect(equivalentesEnQuetzales(datos, { moneda: 'GTQ', tipoDeCambio: '1', fechaDelTipoDeCambio: null })).toEqual({
      totalEnQuetzalesCentavos: 100000,
      retencionesEnQuetzalesCentavos: 10000,
    });
  });
});

describe('el ajuste de saldo hasta MM-C3', () => {
  it('deja ajustar una nota en quetzales', () => {
    expect(() => exigirAjusteEnQuetzales(documento())).not.toThrow();
  });

  it('rechaza una nota en moneda extranjera', () => {
    expect(() => exigirAjusteEnQuetzales(documento({ moneda: 'USD' }))).toThrow(
      expect.objectContaining({ codigo: 'ajuste_en_moneda_extranjera_no_disponible' }),
    );
  });
});
