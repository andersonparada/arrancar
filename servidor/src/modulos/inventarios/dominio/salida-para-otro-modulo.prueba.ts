import { describe, expect, it } from 'vitest';
import { DESTINOS_DE_SALIDA, DESTINOS_GUARDADOS, llevaOrigenLaSalida } from './documento.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import type { RenglonDePlan } from './plan-de-documento.js';
import { planDeSalidaParaOtroModulo } from './salida-para-otro-modulo.js';
import { planDeSalida } from './salida-por-consumo.js';

const renglon: RenglonDePlan = {
  articuloId: 'a1',
  loteId: null,
  cantidad: 5_0000n,
  cantidadEscrita: 5_0000n,
  unidadEscritaId: 'u1',
  costoTotal: 999n,
};

const datos = {
  fecha: '2026-12-01',
  bodegaId: 'b1',
  observaciones: null,
  origen: { modulo: 'ganaderia', documentoId: 'aplicacion-1' },
  conceptoDeGastoId: 'c1',
  localidadId: null,
  departamentoId: null,
  renglones: [renglon],
};

describe('planDeSalidaParaOtroModulo', () => {
  it('es una salida por consumo con destino otro_modulo, ligada a su origen y sin costo escrito', () => {
    const plan = planDeSalidaParaOtroModulo(datos);

    expect(plan).toMatchObject({
      clase: 'salida_por_consumo',
      destino: 'otro_modulo',
      conceptoDeGastoId: 'c1',
      moduloDeOrigen: 'ganaderia',
      documentoDeOrigenId: 'aplicacion-1',
    });
    expect(plan.renglones[0]?.costoTotal).toBe(0n);
  });

  it('el concepto de gasto es opcional (GA-2 capitaliza)', () => {
    expect(planDeSalidaParaOtroModulo({ ...datos, conceptoDeGastoId: null }).conceptoDeGastoId).toBeNull();
  });

  it('exige renglones y módulo de origen', () => {
    expect(() => planDeSalidaParaOtroModulo({ ...datos, renglones: [] })).toThrow(DocumentoInvalido);
    expect(() => planDeSalidaParaOtroModulo({ ...datos, origen: { modulo: ' ', documentoId: 'x' } })).toThrow(
      DocumentoInvalido,
    );
  });

  it('otro_modulo no se ofrece en la salida manual', () => {
    expect(DESTINOS_DE_SALIDA).not.toContain('otro_modulo');
    expect(DESTINOS_GUARDADOS).toContain('otro_modulo');
    expect(llevaOrigenLaSalida('otro_modulo')).toBe(true);
    expect(llevaOrigenLaSalida('gasto')).toBe(false);
    expect(() =>
      planDeSalida({
        fecha: '2026-12-01',
        bodegaId: 'b1',
        observaciones: null,
        renglones: [renglon],
        destino: 'otro_modulo',
        conceptoDeGastoId: null,
        localidadId: null,
        departamentoId: null,
        activoFijoId: null,
        entregadoA: null,
        conLibroDeCompras: false,
        conActivosFijos: false,
      }),
    ).toThrow(DocumentoInvalido);
  });
});
