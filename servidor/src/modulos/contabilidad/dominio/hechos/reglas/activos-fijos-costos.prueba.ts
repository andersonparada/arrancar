import { describe, expect, it } from 'vitest';
import {
  ReglaDeActivoCapitalizado,
  ReglaDeActivoDevueltoAConstruccion,
  ReglaDeActivoPuestoEnUso,
  ReglaDeCostoAnulado,
} from './activos-fijos-costos.js';
import { ReglaDeMejoraCapitalizada } from './activos-fijos-mejoras.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const activo = {
  empresaId: 'empresa-1',
  activoId: 'activo-1',
  claseId: 'clase-1',
  incisoFiscal: 'vehiculos',
  localidadId: null,
  departamentoId: null,
  fecha: '2026-05-10',
  periodo: '2026-05-01',
};

const costo = (cambios: Record<string, unknown> = {}) => ({
  costoId: 'costo-1',
  origen: 'linea_de_compra',
  claseDeCosto: 'compra',
  documentoDeCompraId: 'doc-1',
  lineaDeDocumentoId: 'linea-1',
  montoCentavos: 250_000,
  aplicaAlLibroFiscal: true,
  noEsEdificacion: false,
  ...cambios,
});

describe('capitalizar costos y ponerlos en uso', () => {
  const capitalizar = (costos: object[], enConstruccion = true, tipoDeRegistro = 'activo') =>
    new ReglaDeActivoCapitalizado().planear(
      evento('activos-fijos.activo_capitalizado', {
        ...activo,
        altaConjuntaId: null,
        enConstruccion,
        tipoDeRegistro,
        costos,
      }),
    );

  it('un activo en construcción lleva sus costos de la puente a «construcciones en curso»', () => {
    const plan = capitalizar([costo(), costo({ costoId: 'costo-2', montoCentavos: 50_000 })]);

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'construcciones_en_curso', debe: 300_000 },
      { rol: 'puente_compras_de_activos', haber: 300_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('un activo ya en uso lleva el costo a la cuenta de su clase; una nota de crédito lo baja', () => {
    expect(lineasDe(capitalizar([costo()], false))[0]).toMatchObject({
      rol: 'activo_fijo',
      llave: 'clase-1',
      debe: 250_000,
    });
    expect(lineasDe(capitalizar([costo({ montoCentavos: -40_000 })], false))).toMatchObject([
      { rol: 'activo_fijo', haber: 40_000 },
      { rol: 'puente_compras_de_activos', debe: 40_000 },
    ]);
  });

  it('el saldo inicial y las divisiones no llevan partida', () => {
    expect(capitalizar([costo({ origen: 'saldo_inicial' }), costo({ origen: 'division' })])).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2026-05-10',
    });
  });

  it('un bien de control se fue a gasto: ni capitalizarlo ni anularlo lleva partida de activo fijo', () => {
    expect(capitalizar([costo()], false, 'bien_de_control')).toEqual({
      tipo: 'sin_partida',
      fechaDelHecho: '2026-05-10',
    });
    const anulado = new ReglaDeCostoAnulado().planear(
      evento('activos-fijos.costo_anulado', {
        ...activo,
        costoId: 'costo-1',
        origen: 'manual',
        montoCentavos: 250_000,
        enConstruccion: false,
        tipoDeRegistro: 'bien_de_control',
      }),
    );
    expect(anulado.tipo).toBe('sin_partida');
  });

  it('anular un costo que vino de Inventarios no lleva partida: nunca se contabilizó', () => {
    const plan = new ReglaDeCostoAnulado().planear(
      evento('activos-fijos.costo_anulado', {
        ...activo,
        costoId: 'costo-1',
        origen: 'inventario',
        montoCentavos: 250_000,
        enConstruccion: true,
        tipoDeRegistro: 'activo',
      }),
    );

    expect(plan.tipo).toBe('sin_partida');
  });

  it('anular un costo hace la partida al revés', () => {
    const plan = new ReglaDeCostoAnulado().planear(
      evento('activos-fijos.costo_anulado', {
        ...activo,
        costoId: 'costo-1',
        origen: 'linea_de_compra',
        montoCentavos: 250_000,
        enConstruccion: true,
        tipoDeRegistro: 'activo',
      }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'construcciones_en_curso', haber: 250_000 },
      { rol: 'puente_compras_de_activos', debe: 250_000 },
    ]);
  });

  it('ponerlo en uso no lleva partida si el activo lo entregó otro módulo', () => {
    const plan = new ReglaDeActivoPuestoEnUso().planear(
      evento('activos-fijos.activo_puesto_en_uso', { ...activo, costoCentavos: 300_000, moduloDeOrigen: 'cultivos' }),
    );

    expect(plan.tipo).toBe('sin_partida');
  });

  it('ponerlo en uso pasa el costo de «construcciones en curso» a su clase; deshacerlo lo cancela', () => {
    const plan = new ReglaDeActivoPuestoEnUso().planear(
      evento('activos-fijos.activo_puesto_en_uso', { ...activo, costoCentavos: 300_000 }),
    );
    const deshacer = new ReglaDeActivoDevueltoAConstruccion().planear(
      evento('activos-fijos.activo_devuelto_a_construccion', activo),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'activo_fijo', llave: 'clase-1', debe: 300_000 },
      { rol: 'construcciones_en_curso', haber: 300_000 },
    ]);
    expect(deshacer).toMatchObject({
      cancelacion: {
        origen: { modulo: 'activos-fijos.puestas-en-uso', documentoId: 'activo-1' },
        cancelacion: { forma: 'cancelar', sinVeto: true },
      },
    });
  });
});

describe('mejoras', () => {
  const mejora = (cambios: Record<string, unknown>) =>
    new ReglaDeMejoraCapitalizada().planear(
      evento('activos-fijos.mejora_capitalizada', {
        ...activo,
        mejoraId: 'mejora-1',
        clase: 'mejora',
        vidaUtilRestanteContableMeses: null,
        excesoContableCentavos: 0,
        excesoFiscalCentavos: 0,
        ...cambios,
      }),
    );

  it('una mejora suma al activo contra la puente', () => {
    expect(lineasDe(mejora({ montoCentavos: 80_000 }))).toMatchObject([
      { rol: 'activo_fijo', llave: 'clase-1', debe: 80_000 },
      { rol: 'puente_compras_de_activos', haber: 80_000 },
    ]);
  });

  it('una nota de crédito con exceso devuelve depreciación acumulada contra otros ingresos (V-6)', () => {
    const plan = mejora({ montoCentavos: -30_000, excesoContableCentavos: 10_000 });

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'activo_fijo', haber: 30_000 },
      { rol: 'puente_compras_de_activos', debe: 30_000 },
      { rol: 'depreciacion_acumulada', llave: 'clase-1', debe: 10_000 },
      { rol: 'otros_ingresos', haber: 10_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });
});
