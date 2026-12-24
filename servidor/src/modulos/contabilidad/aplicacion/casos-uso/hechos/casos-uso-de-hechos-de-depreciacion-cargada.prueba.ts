import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';

/** El Haber de la depreciación cargada a Cultivos según dónde quedó el cierre del mes (decisión del 2026-12-21). */
type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;
let cuentas: Record<'gasto' | 'acumulada' | 'otrosIngresos' | 'transitoria', string>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  cuentas = {
    gasto: e.cuentasDeHechos.gasto.id,
    acumulada: await crear('1.6', 'Depreciación acumulada'),
    otrosIngresos: await crear('1.8', 'Otros ingresos'),
    transitoria: await crear('1.9', 'Apertura por regularizar'),
  };
  e.enlaces.enlazar('gasto_de_depreciacion', cuentas.gasto, 'clase-1');
  e.enlaces.enlazar('depreciacion_acumulada', cuentas.acumulada, 'clase-1');
  e.enlaces.enlazar('cultivos_en_proceso', await crear('1.4', 'Cultivos en proceso'), 'maiz');
  e.enlaces.enlazar('otros_ingresos', cuentas.otrosIngresos);
  e.enlaces.enlazar('apertura_por_regularizar', cuentas.transitoria);
});

/** La apertura se armó antes (lo anterior al inicio es «registrado tarde») o después de que ocurrieran los eventos. */
const armarAperturaEn = async (fecha: string) =>
  (await e.inicios.obtener())!.marcarIniciada({ en: new Date(fecha), por: 'u', modulos: [] });

const cuota = { activoId: 'activo-1', claseId: 'clase-1', libro: 'contable', montoCentavos: 50_000, ocioso: false };
const cierre = (periodo: string) =>
  eventoRegistrado('activos-fijos.depreciacion_cerrada', {
    empresaId: operador.empresaId,
    periodo,
    cuotas: [{ ...cuota, incisoFiscal: 'a', localidadId: 'loc-1', departamentoId: null }],
  });

const cargado = (mes: string, fecha: string, cargoId = 'cargo-1') =>
  eventoRegistrado('cultivos.depreciacion_cargada', {
    ...{ empresaId: operador.empresaId, localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz' },
    ...{ claseDeCiclo: 'anual', fecha, mes, cargoId, activoFijoId: 'activo-1' },
    ...{ claseDeActivoId: 'clase-1', aBolsa: false, montoCentavos: 30_000 },
  });

/** La cuenta del Haber de la partida de cada cargo, en el orden en que se contabilizaron. */
const haberDeLosCargos = (): string[] =>
  e
    .partidasAutomaticas()
    .filter((p) => p.instantanea().origenModulo === 'cultivos.cargos-por-depreciacion')
    .flatMap((p) => p.lineas.filter((l) => l.haber > 0).map((l) => l.cuentaId));

describe('el Haber de la depreciación cargada a Cultivos', () => {
  it('cierre del mismo ejercicio: al gasto de depreciación', async () => {
    await e.avisar(cierre('2026-03-01'), cargado('2026-03-01', '2026-03-31'));

    expect(haberDeLosCargos()).toEqual([cuentas.gasto]);
  });

  it('diciembre cargado tras cerrar diciembre: a otros ingresos', async () => {
    await armarAperturaEn('2000-01-01');
    await e.avisar(cierre('2026-12-01'));
    e.periodos.poner(2026, 12, 'cerrado');

    await e.avisar(cargado('2026-12-01', '2027-01-01'));

    expect(haberDeLosCargos()).toEqual([cuentas.otrosIngresos]);
  });

  it('cierre recogido por la apertura: a la transitoria, sin gasto negativo', async () => {
    await armarAperturaEn('2026-06-01');
    const cerrado = cierre('2025-12-01');
    await e.avisar(cerrado);
    await armarAperturaEn('2000-01-01');

    await e.avisar(cargado('2025-12-01', '2025-12-31'));

    expect(e.hechos.de(cerrado.id)!.estado).toBe('anterior_al_inicio');
    expect(haberDeLosCargos()).toEqual([cuentas.transitoria]);
  });

  it('sin ningún evento de cierre que lo explique: a la transitoria', async () => {
    await e.avisar(cargado('2026-03-01', '2026-03-31'));

    expect(haberDeLosCargos()).toEqual([cuentas.transitoria]);
  });

  it('cierre anterior al inicio registrado tarde: al gasto', async () => {
    await armarAperturaEn('2000-01-01');

    await e.avisar(cierre('2025-12-01'), cargado('2025-12-01', '2025-12-31'));

    expect(haberDeLosCargos()).toEqual([cuentas.gasto]);
  });

  it('cierre y cargo de diciembre contabilizados los dos en enero: al gasto', async () => {
    e.periodos.poner(2026, 12, 'cerrado');

    await e.avisar(cierre('2026-12-01'), cargado('2026-12-01', '2027-01-01'));

    expect(haberDeLosCargos()).toEqual([cuentas.gasto]);
  });

  it('cierre con error: el cargo espera y luego se contabiliza', async () => {
    e.enlaces.quitar('depreciacion_acumulada', 'clase-1');
    const cargo = cargado('2026-03-01', '2026-03-31');
    await e.avisar(cierre('2026-03-01'), cargo);
    expect(e.hechos.de(cargo.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_por_contabilizar' });

    e.enlaces.enlazar('depreciacion_acumulada', cuentas.acumulada, 'clase-1');
    await e.reprocesar();

    expect(e.hechos.de(cargo.id)!.estado).toBe('contabilizado');
    expect(haberDeLosCargos()).toEqual([cuentas.gasto]);
  });

  it('varios meses de dos ejercicios cargados juntos: cada mes por separado', async () => {
    await e.avisar(cierre('2026-12-01'));
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(cierre('2027-01-01'));

    await e.avisar(cargado('2026-12-01', '2027-01-01', 'cargo-1'), cargado('2027-01-01', '2027-01-31', 'cargo-2'));

    expect(haberDeLosCargos()).toEqual([cuentas.otrosIngresos, cuentas.gasto]);
  });

  it('un mes con dos altas (anterior al inicio y luego con error) espera: cuenta la última', async () => {
    await armarAperturaEn('2026-06-01');
    await e.avisar(cierre('2025-12-01'));
    await armarAperturaEn('2000-01-01');
    e.enlaces.quitar('depreciacion_acumulada', 'clase-1');
    const cargo = cargado('2025-12-01', '2025-12-31');

    await e.avisar(cierre('2025-12-01'), cargo);

    expect(e.hechos.de(cargo.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_por_contabilizar' });
  });
});
