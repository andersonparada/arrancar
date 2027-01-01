import { describe, expect, it } from 'vitest';
import type { SituacionFiscal } from '../../core/compartido/dominio/iva-estimado-de-compra.js';
import { calcularLineasDeOrden } from './calculo-de-lineas.js';
import type { LineaPedida } from './linea-de-orden.js';

const general: SituacionFiscal = {
  regimenDeLaEmpresa: 'general',
  empresaConCredito: true,
  regimenDelProveedor: 'general',
  tasaDeIva: 1200n,
};

const linea = (cambios: Partial<LineaPedida> = {}): LineaPedida => ({
  tipo: 'bien',
  destinoDelCosto: 'gasto',
  conceptoId: 'c',
  descripcion: 'Abono',
  articuloId: null,
  unidadId: null,
  cantidad: '40',
  precioUnitario: '280',
  montoEstimado: null,
  precioConIva: true,
  exento: false,
  combustible: null,
  ...cambios,
});

const una = (cambios: Partial<LineaPedida>, fiscal = general) =>
  calcularLineasDeOrden([linea(cambios)], { fiscal, combustibles: [] })[0]!;

describe('el total y el costo de una línea', () => {
  it('con IVA incluido, el costo va sin el crédito', () => {
    expect(una({})).toMatchObject({ total: 1_120_000, costo: 1_000_000, tratamientoDeIva: 'con_credito' });
  });

  it('con el precio sin IVA, el total se lo suma', () => {
    expect(una({ precioConIva: false, precioUnitario: '250' })).toMatchObject({ total: 1_120_000, costo: 1_000_000 });
  });

  it('del pequeño contribuyente no hay crédito: cuesta todo', () => {
    const fiscal = { ...general, regimenDelProveedor: 'pequeno_contribuyente' };

    expect(una({ precioConIva: false }, fiscal)).toMatchObject({ total: 1_120_000, costo: 1_120_000 });
    expect(una({}, fiscal).costo).toBe(1_120_000);
  });

  it('lo exento no lleva IVA que separar', () => {
    expect(una({ exento: true }).costo).toBe(1_120_000);
  });

  it('el IDP del combustible va al costo y no lleva IVA', () => {
    const [combustible] = calcularLineasDeOrden(
      [linea({ cantidad: '10', precioUnitario: '35', combustible: { combustibleId: 'd', galones: '10' } })],
      { fiscal: general, combustibles: [{ idpCentavos: 1300, ivaExento: false }] },
    );

    // (350.00 − 13.00) / 1.12 = 300.89 de base, más el IDP.
    expect(combustible).toMatchObject({ total: 35_000, costo: 31_389 });
  });

  it('redondea cantidad por precio una sola vez', () => {
    expect(una({ cantidad: '1.5', precioUnitario: '0.333333', exento: true }).total).toBe(50);
  });

  it('sin precio ni estimado queda en cero; con estimado, lo toma', () => {
    expect(una({ precioUnitario: null }).total).toBe(0);
    expect(una({ precioUnitario: null, montoEstimado: '500.00' }).total).toBe(50_000);
  });

  it.each([
    ['cantidad cero', { cantidad: '0' }],
    ['precio negativo', { precioUnitario: '-1' }],
    ['precio y estimado a la vez', { montoEstimado: '1.00' }],
    ['servicio a bodega', { tipo: 'servicio', destinoDelCosto: 'inventario' }],
    ['descripción vacía', { descripcion: '  ' }],
  ] as const)('rechaza %s', (_caso, cambios) => {
    expect(() => una(cambios)).toThrow();
  });

  it('una orden sin líneas no vale', () => {
    expect(() => calcularLineasDeOrden([], { fiscal: general, combustibles: [] })).toThrow();
  });
});
