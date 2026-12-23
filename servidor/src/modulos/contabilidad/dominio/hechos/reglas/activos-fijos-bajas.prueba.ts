import { describe, expect, it } from 'vitest';
import { ReglaDeActivoDadoDeBaja, ReglaDeActivoVendido, ReglaDeBajaAnulada } from './activos-fijos-bajas.js';
import { ReglaDeDepreciacionCerrada, ReglaDeDepreciacionReabierta } from './activos-fijos-depreciacion.js';
import { ReglaDeActivosFijosSinPartida } from './activos-fijos-sin-partida.js';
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

const salida = {
  ...activo,
  bajaId: 'baja-1',
  costoCentavos: 250_000,
  costoFiscalCentavos: 250_000,
  depreciacionAcumuladaContableCentavos: 100_000,
  depreciacionAcumuladaFiscalCentavos: 120_000,
  valorEnLibrosCentavos: 150_000,
};

describe('bajas y ventas', () => {
  it('una baja saca el costo y la acumulada, y lo que quedaba en libros es pérdida', () => {
    const plan = new ReglaDeActivoDadoDeBaja().planear(
      evento('activos-fijos.activo_dado_de_baja', { ...salida, causa: 'robo' }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'activo_fijo', llave: 'clase-1', haber: 250_000 },
      { rol: 'depreciacion_acumulada', llave: 'clase-1', debe: 100_000 },
      { rol: 'perdida_en_baja_de_activos', debe: 150_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('con la acumulada negativa de unos días, va al Haber y la partida cuadra (CT-ORI-e)', () => {
    const plan = new ReglaDeActivoDadoDeBaja().planear(
      evento('activos-fijos.activo_dado_de_baja', {
        ...salida,
        causa: 'robo',
        depreciacionAcumuladaContableCentavos: -50_000,
        valorEnLibrosCentavos: 300_000,
      }),
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'activo_fijo', haber: 250_000 },
      { rol: 'depreciacion_acumulada', debe: 0, haber: 50_000 },
      { rol: 'perdida_en_baja_de_activos', debe: 300_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('un bien de control (sin costo en libros) no lleva partida al darlo de baja', () => {
    const plan = new ReglaDeActivoDadoDeBaja().planear(
      evento('activos-fijos.activo_dado_de_baja', {
        ...salida,
        causa: 'otra',
        costoCentavos: 0,
        valorEnLibrosCentavos: 0,
      }),
    );

    expect(plan.tipo).toBe('sin_partida');
  });

  const vender = (cambios: Record<string, unknown>) =>
    new ReglaDeActivoVendido().planear(
      evento('activos-fijos.activo_vendido', {
        ...salida,
        precioCentavos: 200_000,
        ivaCentavos: 24_000,
        serieFel: 'A',
        numeroFel: '15',
        autorizacionFel: 'x',
        resultadoContableCentavos: 50_000,
        resultadoFiscalCentavos: 0,
        ...cambios,
      }),
    );

  it('una venta con ganancia deja lo por cobrar, el IVA y el resultado', () => {
    const plan = vender({});

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cuentas_por_cobrar_otras', debe: 224_000 },
      { rol: 'iva_debito_fiscal', haber: 24_000 },
      { rol: 'activo_fijo', haber: 250_000 },
      { rol: 'depreciacion_acumulada', debe: 100_000 },
      { rol: 'resultado_en_venta_de_activos', haber: 50_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('una venta con pérdida lleva el resultado al Debe', () => {
    const plan = vender({ precioCentavos: 100_000, ivaCentavos: 12_000 });

    expect(lineasDe(plan).at(-1)).toMatchObject({ rol: 'resultado_en_venta_de_activos', debe: 50_000 });
    expect(descuadre(plan)).toBe(0);
  });

  it('la venta de un bien de control lleva todo el precio al resultado', () => {
    const plan = vender({ costoCentavos: 0, depreciacionAcumuladaContableCentavos: 0, valorEnLibrosCentavos: 0 });

    expect(lineasDe(plan).at(-1)).toMatchObject({ rol: 'resultado_en_venta_de_activos', haber: 200_000 });
    expect(descuadre(plan)).toBe(0);
  });

  it('anular una baja cancela su partida sin vetar', () => {
    const plan = new ReglaDeBajaAnulada().planear(
      evento('activos-fijos.baja_anulada', { ...activo, bajaId: 'baja-1' }),
    );

    expect(plan).toMatchObject({
      cancelacion: {
        origen: { modulo: 'activos-fijos.bajas', documentoId: 'baja-1' },
        cancelacion: { forma: 'cancelar', sinVeto: true },
      },
    });
  });
});

const cuota = (cambios: Record<string, unknown> = {}) => ({
  activoId: 'activo-1',
  claseId: 'clase-1',
  incisoFiscal: 'vehiculos',
  libro: 'contable',
  montoCentavos: 3_750,
  localidadId: null,
  departamentoId: null,
  ocioso: false,
  ...cambios,
});

describe('la depreciación del mes', () => {
  const cerrar = (cuotas: object[]) =>
    new ReglaDeDepreciacionCerrada().planear(
      evento('activos-fijos.depreciacion_cerrada', {
        empresaId: 'empresa-1',
        periodo: '2026-02-01',
        cuotas,
        totalContableCentavos: 0,
        totalFiscalCentavos: 0,
        regimenIsr: null,
      }),
    );

  it('suma las cuotas contables por clase y ubicación, con la fecha del último día del mes', () => {
    const plan = cerrar([
      cuota(),
      cuota({ activoId: 'activo-2', montoCentavos: 1_250 }),
      cuota({ activoId: 'activo-3', claseId: 'clase-2', localidadId: 'finca', montoCentavos: 900 }),
      cuota({ libro: 'fiscal', montoCentavos: 4_167 }),
    ]);

    expect(plan).toMatchObject({ partida: { fechaDelHecho: '2026-02-28' } });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'gasto_de_depreciacion', llave: 'clase-1', debe: 5_000, localidadId: null },
      { rol: 'depreciacion_acumulada', llave: 'clase-1', haber: 5_000 },
      { rol: 'gasto_de_depreciacion', llave: 'clase-2', debe: 900, localidadId: 'finca' },
      { rol: 'depreciacion_acumulada', llave: 'clase-2', haber: 900 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });

  it('sin cuotas contables no hay partida', () => {
    expect(cerrar([cuota({ libro: 'fiscal' })])).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-02-28' });
  });

  it('reabrir el mes cancela la misma partida, con veto si ya cerró la contabilidad', () => {
    const cerrada = cerrar([cuota()]);
    const reabierta = new ReglaDeDepreciacionReabierta().planear(
      evento('activos-fijos.depreciacion_reabierta', {
        empresaId: 'empresa-1',
        periodo: '2026-02-01',
        motivo: 'Corrección de una cuota',
        totalContableCentavos: 3_750,
        totalFiscalCentavos: 0,
      }),
    );

    expect(reabierta).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { cancelacion: { forma: 'cancelar', sinVeto: false } },
    });
    const origenDeCerrar = cerrada.tipo === 'partida' ? cerrada.partida.origen : null;
    expect(reabierta.tipo === 'cancelacion' ? reabierta.cancelacion.origen : null).toEqual(origenDeCerrar);
  });
});

it('los traslados, las divisiones y el cambio de base fiscal no llevan partida', () => {
  const plan = new ReglaDeActivosFijosSinPartida().planear(evento('activos-fijos.activo_trasladado', activo));

  expect(plan).toEqual({ tipo: 'sin_partida', fechaDelHecho: '2026-05-10' });
});
