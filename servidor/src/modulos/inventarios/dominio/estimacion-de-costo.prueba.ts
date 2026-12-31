import { describe, expect, it } from 'vitest';
import {
  AVISO_DE_EMPRESA_SIN_REGIMEN,
  AVISO_DE_PROVEEDOR_SIN_REGIMEN,
  avisoDeRegimen,
  costoDelPrecioEscrito,
  costoPropuesto,
  type PrecioEscrito,
  type SituacionFiscal,
} from './estimacion-de-costo.js';

const fiscal = (cambios: Partial<SituacionFiscal> = {}): SituacionFiscal => ({
  regimenDeLaEmpresa: 'general',
  empresaConCredito: true,
  regimenDelProveedor: 'general',
  tasaDeIva: 1200n,
  ...cambios,
});

/** 40 sacos a Q280 con IVA. */
const vale = (cambios: Partial<PrecioEscrito> = {}): PrecioEscrito => ({
  monto: 1_120_000n,
  precioConIva: true,
  idp: 0n,
  ivaExento: false,
  ...cambios,
});

describe('estimación del costo según el régimen (ME-LLEGO §3)', () => {
  const casos = [
    { caso: 'proveedor general', cambios: {}, costo: 1_000_000n, tratamiento: 'con_credito' },
    ...['pequeno_contribuyente', 'sin_inscripcion'].map((regimenDelProveedor) => ({
      caso: regimenDelProveedor,
      cambios: { regimenDelProveedor },
      costo: 1_120_000n,
      tratamiento: 'proveedor_sin_credito',
    })),
    {
      caso: 'sin datos del proveedor',
      cambios: { regimenDelProveedor: null },
      costo: 1_120_000n,
      tratamiento: 'regimen_desconocido',
    },
    {
      caso: 'empresa sin crédito',
      cambios: { empresaConCredito: false },
      costo: 1_120_000n,
      tratamiento: 'empresa_sin_credito',
    },
    {
      caso: 'empresa sin datos',
      cambios: { empresaConCredito: false, regimenDeLaEmpresa: null },
      costo: 1_120_000n,
      tratamiento: 'regimen_desconocido',
    },
  ];

  it.each(casos)('$caso', ({ cambios, costo, tratamiento }) => {
    const estimado = costoDelPrecioEscrito(vale(), fiscal(cambios));

    expect(estimado).toEqual({ costo, ivaEstimado: 1_120_000n - costo, tratamiento });
  });

  it('al combustible se le quita el IDP antes de separar el IVA: 10 galones a Q28 con IDP de Q13', () => {
    expect(costoDelPrecioEscrito(vale({ monto: 28_000n, idp: 1_300n }), fiscal())).toMatchObject({
      costo: 25_139n,
      ivaEstimado: 2_861n,
    });
  });

  it('un precio sin IVA: con crédito cuesta lo escrito y sin crédito, lo escrito más el IVA', () => {
    const sinIva = vale({ monto: 1_000_000n, precioConIva: false });

    expect(costoDelPrecioEscrito(sinIva, fiscal()).costo).toBe(1_000_000n);
    expect(costoDelPrecioEscrito(sinIva, fiscal({ empresaConCredito: false })).costo).toBe(1_120_000n);
    expect(costoDelPrecioEscrito(sinIva, fiscal({ regimenDelProveedor: 'pequeno_contribuyente' })).costo).toBe(
      1_000_000n,
    );
  });

  it('el costo que viene del kardex ya es neto: no se le quita IVA otra vez', () => {
    expect(costoPropuesto(1_000_000n, fiscal())).toEqual({
      costo: 1_000_000n,
      ivaEstimado: 120_000n,
      tratamiento: 'con_credito',
    });
  });

  it('avisa solo cuando no se sabe el régimen', () => {
    expect(avisoDeRegimen(fiscal())).toBeNull();
    expect(avisoDeRegimen(fiscal({ regimenDelProveedor: null }))).toBe(AVISO_DE_PROVEEDOR_SIN_REGIMEN);
    expect(avisoDeRegimen(fiscal({ regimenDeLaEmpresa: null, empresaConCredito: false }))).toBe(
      AVISO_DE_EMPRESA_SIN_REGIMEN,
    );
  });
});
