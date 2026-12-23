import { describe, expect, it } from 'vitest';
import { ReglaDeCicloCerrado } from './cultivos-ciclo-cerrado.js';
import {
  ReglaDeCicloReabierto,
  ReglaDeInicioDeProduccionAnulado,
  ReglaDePlantacionEnProduccion,
} from './cultivos-cierres.js';
import { ReglaDeCosechaAnulada, ReglaDeCosechaRegistrada } from './cultivos-cosechas.js';
import { ReglaDeInsumosRecalculados } from './cultivos-insumos-recalculados.js';
import { ReglaDeAplicacionAnulada, ReglaDeInsumosAplicados } from './cultivos-insumos.js';
import { ReglaDeAjusteDeRentaAnulado, ReglaDeRentaAjustadaAlCerrar } from './cultivos-renta-en-especie.js';
import { contexto } from './pruebas-de-costos.soporte.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const base = {
  empresaId: 'e',
  localidadId: 'loc-1',
  cicloId: 'ciclo-1',
  cultivoId: 'maiz',
  claseDeCiclo: 'anual',
  fecha: '2026-05-10',
};

const renglon = { movimientoId: 'm1', articuloId: 'a1', tipoDeInventario: 'materia_prima' };

describe('insumos aplicados (§9.3)', () => {
  const aplicacion = (costoCentavos: number, variacionCentavos: number) => ({
    ...base,
    aplicacionId: 'ap-1',
    documentoDeInventarioId: 'doc-1',
    renglones: [{ ...renglon, costoCentavos, variacionCentavos }],
  });
  const aplicar = (datos: object) => new ReglaDeInsumosAplicados().planear(evento('cultivos.insumos_aplicados', datos));
  const anular = (datos: object) =>
    new ReglaDeAplicacionAnulada().planear(evento('cultivos.aplicacion_anulada', datos));

  it('carga en proceso contra el inventario del tipo de cada insumo', () => {
    const plan = aplicar(aplicacion(5_000, 0));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan).filter((l) => l.debe || l.haber)).toMatchObject([
      { rol: 'cultivos_en_proceso', llave: 'maiz', debe: 5_000 },
      { rol: 'inventario', llave: 'materia_prima', haber: 5_000 },
    ]);
  });

  it('al anular devuelve el costo más la variación al inventario', () => {
    const plan = anular(aplicacion(5_000, 700));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'cultivos_en_proceso', haber: 5_000 },
      { rol: 'variacion_de_produccion_agricola', haber: 700 },
      { rol: 'inventario', llave: 'materia_prima', debe: 5_700 },
    ]);
    expect(plan).toMatchObject({ partida: { accesoria: true, origen: { modulo: 'cultivos.aplicaciones' } } });
  });

  it('con la variación negativa al anular, la variación va al Debe', () => {
    const plan = anular(aplicacion(5_000, -700));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)[1]).toMatchObject({ rol: 'variacion_de_produccion_agricola', debe: 700 });
    expect(lineasDe(plan)[2]).toMatchObject({ rol: 'inventario', debe: 4_300 });
  });

  it('sin el tipo de inventario falla: nunca usa la cuenta general', () => {
    const datos = aplicacion(5_000, 0);
    datos.renglones[0]!.tipoDeInventario = '';

    expect(() => aplicar(datos)).toThrow('tipoDeInventario');
  });

  const recalculo = (cambios: object) => ({ ...base, ...renglon, aplicacionId: 'ap-1', ...cambios });
  const planearRecalculos = (datos: object, version = 2) =>
    new ReglaDeInsumosRecalculados().planear({ ...evento('cultivos.insumos_recalculados', datos), version });
  /** Sin contrapartida es la versión 1: un solo insumo en la raíz. */
  const recalcular = (tratamiento: string, contrapartida: string | undefined, diferenciaCentavos = 300) => {
    const cambio = recalculo({ diferenciaCentavos, tratamiento, contrapartida });
    if (!contrapartida) return planearRecalculos(cambio, 1);
    return planearRecalculos({ fecha: cambio.fecha, renglones: [cambio] });
  };

  const EP = 'cultivos_en_proceso';
  const V = 'variacion_de_produccion_agricola';

  it.each<[string, string, string | undefined, string, string]>([
    ['del inventario al ciclo', 'al_ciclo', 'inventario', EP, 'inventario'],
    ['de la versión 1, del inventario', 'al_ciclo', undefined, EP, 'inventario'],
    ['del inventario a variación', 'a_variacion', 'inventario', V, 'inventario'],
    ['de la variación al ciclo', 'al_ciclo', 'variacion', EP, V],
    ['lo que vuelve al reabrir', 'desde_variacion', 'variacion', EP, V],
  ])('el recálculo %s', (_nombre, ...[tratamiento, contrapartida, alDebe, alHaber]) => {
    const sube = recalcular(tratamiento, contrapartida);
    const baja = recalcular(tratamiento, contrapartida, -300);

    expect(sube).toMatchObject({ tipo: 'partida', partida: { accesoria: true } });
    expect(lineasDe(sube)).toMatchObject([
      { rol: alDebe, debe: 300 },
      { rol: alHaber, haber: 300 },
    ]);
    expect(lineasDe(baja)).toMatchObject([
      { rol: alDebe, haber: 300 },
      { rol: alHaber, debe: 300 },
    ]);
  });

  it('de la variación a la variación, o en cero, no lleva partida; sin contrapartida no puede volver', () => {
    expect(recalcular('a_variacion', 'variacion').tipo).toBe('sin_partida');
    expect(recalcular('al_ciclo', 'inventario', 0).tipo).toBe('sin_partida');
    expect(() => recalcular('desde_variacion', 'inventario')).toThrow('contrapartida');
  });

  it('con varios insumos da una partida por aplicación y fecha, y sin renglones falla', () => {
    const al = (aplicacionId: string, fecha: string) =>
      recalculo({ aplicacionId, fecha, diferenciaCentavos: 100, tratamiento: 'al_ciclo', contrapartida: 'variacion' });

    const plan = planearRecalculos({
      fecha: '2026-03-01',
      renglones: [
        al('ap-1', '2026-03-01'),
        al('ap-1', '2026-03-01'),
        al('ap-1', '2026-04-01'),
        al('ap-2', '2026-03-01'),
      ],
    });

    expect(plan).toMatchObject({
      tipo: 'partidas',
      partidas: [
        { fechaDelHecho: '2026-03-01', origen: { documentoId: 'ap-1' } },
        { fechaDelHecho: '2026-04-01', origen: { documentoId: 'ap-1' } },
        { fechaDelHecho: '2026-03-01', origen: { documentoId: 'ap-2' } },
      ],
    });
    expect(() => planearRecalculos({ fecha: '2026-03-01', renglones: [] })).toThrow('renglones');
  });
});

describe('cosecha (§9.3)', () => {
  const cosecha = (valuacion: string, cambios: object = {}) => ({
    ...base,
    cosechaId: 'co-1',
    documentoDeInventarioId: 'doc-1',
    valuacion,
    renglones: [
      { ...renglon, tipoDeInventario: 'producto_terminado', costoCentavos: 8_000 },
      { ...renglon, movimientoId: 'm2', tipoDeInventario: 'producto_terminado', costoCentavos: 0 },
    ],
    ...cambios,
  });
  const registrar = (datos: object) =>
    new ReglaDeCosechaRegistrada().planear(evento('cultivos.cosecha_registrada', datos));

  it('al costo sale del ciclo y el renglón de costo cero no lleva línea', () => {
    const plan = registrar(cosecha('costo'));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'inventario', llave: 'producto_terminado', debe: 8_000 },
      { rol: 'cultivos_en_proceso', llave: 'maiz', haber: 8_000 },
    ]);
  });

  it('a valor de referencia acredita el ingreso por producción en formación', () => {
    const plan = registrar(cosecha('valor_de_referencia', { claseDeCiclo: 'formacion' }));

    expect(lineasDe(plan).at(-1)).toMatchObject({ rol: 'ingresos_por_produccion_en_formacion', haber: 8_000 });
  });

  it('el subproducto de un ciclo cerrado usa su rol y, sin enlace, otros ingresos', () => {
    const plan = registrar(cosecha('otros_ingresos'));

    expect(lineasDe(plan).at(-1)).toMatchObject({
      rol: 'otros_ingresos_de_subproductos',
      alternativa: { rol: 'otros_ingresos' },
      haber: 8_000,
    });
  });

  it('sin costo no hay partida, y anularla reversa la de la cosecha', () => {
    expect(registrar(cosecha('costo', { renglones: [] })).tipo).toBe('sin_partida');
    expect(new ReglaDeCosechaAnulada().planear(evento('cultivos.cosecha_anulada', cosecha('costo')))).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { origen: { modulo: 'cultivos.cosechas' } },
    });
  });
});

describe('cierre y plantación en producción (§9.3)', () => {
  const sinMontos = {
    ...{ diferenciaCentavos: 0, ajustadoCentavos: 0, absorbidoCentavos: 0, aResultadosCentavos: 0 },
    ...{ deterioroCentavos: 0, documentosDeInventarioIds: [] as string[] },
  };
  const cierre = { ...base, ...sinMontos, cierreId: 'ci-1', diferenciaCentavos: 200, deterioroCentavos: 200 };
  const dosDocumentos = { documentosDeInventarioIds: ['adicional', 'rebaja'] };
  const cerrar = (cambios: object = {}) =>
    new ReglaDeCicloCerrado().planear(evento('cultivos.ciclo_cerrado', { ...cierre, ...cambios }), contexto);

  it('el cierre anterior sin documentos lleva el deterioro; sin montos ni documentos no lleva partida', () => {
    const plan = cerrar();

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'deterioro_de_produccion_agricola', debe: 200 },
      { rol: 'cultivos_en_proceso', haber: 200 },
    ]);
    expect(cerrar(sinMontos).tipo).toBe('sin_partida');
  });

  it('el cierre anterior con documentos espera y su partida es accesoria', () => {
    const compensados = { ...sinMontos, ...dosDocumentos, absorbidoCentavos: -25_000, aResultadosCentavos: 25_000 };

    expect(cerrar(compensados)).toMatchObject({ tipo: 'en_espera', codigo: 'cierre_pendiente_de_inventarios' });
    expect(cerrar({ ...sinMontos, ...dosDocumentos })).toMatchObject({ partidas: [{ accesoria: true }] });
  });

  it('reabrir reversa lo del cierre', () => {
    expect(new ReglaDeCicloReabierto().planear(evento('cultivos.ciclo_reabierto', cierre))).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { origen: { modulo: 'cultivos.cierres', documentoId: 'ci-1' } },
    });
  });

  const plantacion = {
    ...{ ...base, claseDeCiclo: 'formacion', montoCentavos: 40_000 },
    ...{ plantacionId: 'pl-1', activoFijoId: 'af-1', claseDeActivoId: 'clase-plantaciones' },
  };

  it('pasa de plantaciones en formación al activo de su clase, y anularlo lo reversa', () => {
    const plan = new ReglaDePlantacionEnProduccion().planear(evento('cultivos.plantacion_en_produccion', plantacion));

    expect(descuadre(plan)).toBe(0);
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'activo_fijo', llave: 'clase-plantaciones', debe: 40_000 },
      { rol: 'plantaciones_en_formacion', llave: 'maiz', haber: 40_000 },
    ]);
    expect(
      new ReglaDeInicioDeProduccionAnulado().planear(evento('cultivos.inicio_de_produccion_anulado', plantacion)),
    ).toMatchObject({ tipo: 'cancelacion', cancelacion: { origen: { documentoId: 'pl-1' } } });
  });
});

describe('ajuste de la renta al cerrar (§5.11)', () => {
  const ajuste = { ...base, ajusteId: 'aj-1', arrendadorTerceroId: 't-1', montoCentavos: 500 };
  const ajustar = (montoCentavos: number) =>
    new ReglaDeRentaAjustadaAlCerrar().planear(
      evento('cultivos.renta_ajustada_al_cerrar', { ...ajuste, montoCentavos }),
    );

  it('lo que falta se devenga contra la renta por pagar y lo de más se revierte', () => {
    expect(lineasDe(ajustar(500))).toMatchObject([
      { rol: 'cultivos_en_proceso', debe: 500 },
      { rol: 'renta_en_especie_por_pagar', haber: 500, terceroId: 't-1' },
    ]);
    expect(lineasDe(ajustar(-500))).toMatchObject([
      { rol: 'cultivos_en_proceso', haber: 500 },
      { rol: 'renta_en_especie_por_pagar', debe: 500 },
    ]);
    expect(ajustar(0).tipo).toBe('sin_partida');
  });

  it('sin arrendador el ajuste queda con error y no se asienta; la anulación no lo necesita', () => {
    const sinArrendador = { ...ajuste, arrendadorTerceroId: null };
    const ajustarSinTercero = () =>
      new ReglaDeRentaAjustadaAlCerrar().planear(evento('cultivos.renta_ajustada_al_cerrar', sinArrendador));

    expect(ajustarSinTercero).toThrow(expect.objectContaining({ codigo: 'renta_sin_arrendador' }) as Error);
    expect(
      new ReglaDeAjusteDeRentaAnulado().planear(evento('cultivos.ajuste_de_renta_anulado', sinArrendador)).tipo,
    ).toBe('cancelacion');
  });

  it('reabrir reversa el ajuste', () => {
    expect(new ReglaDeAjusteDeRentaAnulado().planear(evento('cultivos.ajuste_de_renta_anulado', ajuste))).toMatchObject(
      { cancelacion: { origen: { modulo: 'cultivos.ajustes-de-renta', documentoId: 'aj-1' } } },
    );
  });
});
