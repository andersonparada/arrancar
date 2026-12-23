import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { operadorDeDivisiones } from '../../../pruebas/armar-divisiones.soporte.js';
import type { ResumenDeCargaInicial, SaldoDeCultivos } from '../../puertos/carga-inicial.js';
import { ResponderSaldosDeAuxiliaresDeCultivos } from './responder-saldos-de-auxiliares.js';
import { RevisarCierreDeCargaEnCultivos } from './revisar-cierre-de-carga.js';

const operador = operadorDeDivisiones;
const SALDOS: SaldoDeCultivos[] = [
  { rol: 'cultivos_en_proceso', llave: 'c1', etiqueta: 'Maíz', montoCentavos: 160_000 },
  { rol: 'plantaciones_en_formacion', llave: 'c2', etiqueta: 'Café', montoCentavos: 70_000 },
  { rol: 'costos_agricolas_por_distribuir', llave: 'l1', etiqueta: 'Finca', montoCentavos: 5_000 },
];

let permisos: Set<string>;
let localidadesQueVe: number;
let resumen: ResumenDeCargaInicial;
let nombrados: { sinSaldo: string[]; sinActivo: string[] };

const saldos = { hasta: async () => SALDOS };
const revisar = () =>
  new RevisarCierreDeCargaEnCultivos({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    permisos: { tiene: async (_operador, permiso) => permisos.has(permiso) },
    saldos,
    consultas: {
      ciclosSinSaldoInicial: async () => nombrados.sinSaldo.map((nombre) => ({ id: nombre, nombre })),
      plantacionesSinActivo: async () => nombrados.sinActivo.map((nombre) => ({ id: nombre, nombre })),
      resumenDeLaEmpresa: async () => resumen,
      localidadesQueVe: async () => localidadesQueVe,
      ciclosConCorteDesde: async () => 0,
      costosAntesDe: async () => [],
      revisionDeSaldosIniciales: async () => [],
    },
  }).ejecutar(operador, { fechaDeInicio: '2027-01-01' });

beforeEach(() => {
  permisos = new Set(['cultivos.costos.ver']);
  localidadesQueVe = 2;
  resumen = { ciclosSinSaldo: 0, plantacionesSinActivo: 0, ciclosConSaldo: 1, localidades: 2 };
  nombrados = { sinSaldo: [], sinActivo: [] };
});

describe('RevisarCierreDeCargaEnCultivos', () => {
  it('con costos.ver y todas las localidades da las cifras de toda la empresa', async () => {
    const revision = await revisar();

    expect(revision!.cifras.map((c) => [c.clave, c.valor])).toEqual([
      ['total_cultivos_en_proceso', '1600.00'],
      ['total_plantaciones_en_formacion', '700.00'],
      ['total_bolsa_comun', '50.00'],
    ]);
    expect(revision!.hallazgos).toEqual([]);
  });

  it('sin costos.ver no hay cifras y sale el aviso de cifras reservadas', async () => {
    permisos.clear();

    const revision = await revisar();

    expect(revision!.cifras).toEqual([]);
    expect(revision!.hallazgos.map((h) => [h.codigo, h.nivel])).toEqual([['cifras_de_costo_reservadas', 'aviso']]);
  });

  it('con costos.ver pero viendo menos localidades que la empresa tampoco hay cifras', async () => {
    localidadesQueVe = 1;

    const revision = await revisar();

    expect(revision!.cifras).toEqual([]);
    expect(revision!.hallazgos.map((h) => h.codigo)).toEqual(['cifras_de_costo_reservadas']);
  });

  it('nombra lo que ve y cuenta el resto de la empresa para que los avisos no queden cortos', async () => {
    resumen = { ciclosSinSaldo: 5, plantacionesSinActivo: 2, ciclosConSaldo: 0, localidades: 2 };
    nombrados = { sinSaldo: ['MAIZ-1', 'MAIZ-2'], sinActivo: ['PL-1', 'PL-2'] };

    const revision = await revisar();

    expect(revision!.hallazgos.map((h) => h.codigo)).toEqual([
      'ciclo_sin_saldo_inicial',
      'ciclo_sin_saldo_inicial',
      'ciclo_sin_saldo_inicial_sin_nombrar',
      'plantacion_en_produccion_sin_activo',
      'plantacion_en_produccion_sin_activo',
    ]);
    expect(revision!.hallazgos[2]!.mensaje).toContain('3 ciclos más');
  });

  it('sin nada que decir y con cifras visibles responde null', async () => {
    resumen = { ciclosSinSaldo: 0, plantacionesSinActivo: 0, ciclosConSaldo: 0, localidades: 2 };
    saldos.hasta = async () => [];

    expect(await revisar()).toBeNull();
    saldos.hasta = async () => SALDOS;
  });
});

describe('ResponderSaldosDeAuxiliaresDeCultivos', () => {
  const responder = () =>
    new ResponderSaldosDeAuxiliaresDeCultivos({
      saldos,
      permisos: { tiene: async (_operador, permiso) => permisos.has(permiso) },
    }).ejecutar(operador, { fecha: '2026-12-31' });

  it('con costos.ver no reserva los montos y siempre da las líneas completas', async () => {
    const respuesta = await responder();

    expect(respuesta.montosReservados).toBe(false);
    expect(respuesta.lineas.map((l) => l.montoCentavos)).toEqual([160_000, 70_000, 5_000]);
  });

  it('sin costos.ver reserva los montos pero las líneas del asiento van completas', async () => {
    permisos.clear();

    const respuesta = await responder();

    expect(respuesta.montosReservados).toBe(true);
    expect(respuesta.lineas.map((l) => l.montoCentavos)).toEqual([160_000, 70_000, 5_000]);
  });
});
