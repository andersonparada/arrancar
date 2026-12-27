import { describe, expect, it } from 'vitest';
import {
  claseDeLaAnulacion,
  claseDeLaLinea,
  diaDeLaAnulacion,
} from '../../../dominio/hechos/anulaciones-de-lo-recogido.js';
import { partidaContraria, type Contraria } from '../../../dominio/hechos/partida-contraria.js';
import {
  partidasDeAlta,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { catalogoDeReglasDeContabilizacion } from '../../../dominio/hechos/reglas-de-contabilizacion.js';
import { ContrariasDeLoRecogido } from './contrarias-de-lo-recogido.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Las filas de CT-ORI-r2b: qué carga y qué abona reabrir un anticipo cuya liquidación recogió la apertura. */

const ARMADA = new Date('2026-09-05T12:00:00Z');
const CONTEXTO = {
  fechaDeInicio: '2026-09-01',
  ejerciciosCerrados: new Set<number>(),
  aperturaArmadaEn: ARMADA,
} as unknown as ContextoDeReglas;

const liquidacion = (cambios: object) => ({
  ...{ anticipoId: 'n', numero: 1, fecha: '2026-08-10', devueltoCentavos: 0, reembolsadoCentavos: 0 },
  ...{ noLiquidadoCentavos: 0, destinoDeNoLiquidado: null },
  ...{ cuentaBancariaDeDevolucionId: 'b', cuentaBancariaDeReembolsoId: 'b' },
  ...cambios,
});

const evento = (nombre: string, datos: object, ocurridoEn = new Date('2026-10-05T18:00:00Z')): EventoParaRegla => ({
  id: nombre,
  nombre,
  version: 1,
  datos,
  ocurridoEn,
});

const alta = (datos: object) => evento('cuentas-por-liquidar.anticipo_liquidado', datos);
const reapertura = (anulacionEnBancos: string | null, ocurridoEn?: Date) =>
  evento(
    'cuentas-por-liquidar.anticipo_reabierto',
    { ...liquidacion({}), fecha: '2026-10-05', anulacionEnBancos },
    ocurridoEn,
  );

const planear = (uno: EventoParaRegla) => catalogoDeReglasDeContabilizacion().de(uno.nombre)!.planear(uno, CONTEXTO);

async function contrariaDe(datos: object, anulacion: EventoParaRegla): Promise<Contraria> {
  const plan = planear(anulacion);
  if (plan.tipo !== 'cancelacion') throw new Error('Se esperaba una cancelación.');
  const contraria = new ContrariasDeLoRecogido({} as DependenciasDeHechos).de(
    { evento: anulacion, contexto: CONTEXTO, cancelacion: plan.cancelacion, origenCorregido: null },
    { evento: alta(datos), partidas: partidasDeAlta(planear(alta(datos))) },
  );
  if (!contraria) throw new Error('No sabe armar la contraria.');
  const informado = { modulos: new Set(['bancos', 'cuentas-por-liquidar']), destino: contraria.destino };
  return partidaContraria(await contraria.candidatas(), informado);
}

function netas(contraria: Contraria): Record<string, number> {
  const lineas: readonly LineaPlanificada[] = contraria.tipo === 'partida' ? contraria.lineas : [];
  const por: Record<string, number> = {};
  for (const { rol, debe, haber } of lineas) por[rol] = (por[rol] ?? 0) + debe - haber;
  return por;
}

const BANCO = 'cuenta_bancaria';
const ANTICIPOS = 'anticipos_por_liquidar';
const TRANSITORIA = 'apertura_por_regularizar';
const ANTES_DE_ARMAR = new Date('2026-09-02T12:00:00Z');

const devuelto = liquidacion({ devueltoCentavos: 1000 });
const reembolsado = liquidacion({ reembolsadoCentavos: 200 });
const perdido = liquidacion({ noLiquidadoCentavos: 500, destinoDeNoLiquidado: 'perdida' });
const cobrado = liquidacion({ noLiquidadoCentavos: 500, destinoDeNoLiquidado: 'cobrar' });

describe('reabrir después de armar quita toda la liquidación que la apertura traía', () => {
  it.each([
    ['devolvió', devuelto, 'con_inverso', { [ANTICIPOS]: 1000, [BANCO]: -1000 }],
    ['se reembolsó', reembolsado, 'sin_inverso', { [BANCO]: 200, [ANTICIPOS]: -200 }],
    ['pérdida', perdido, null, { [ANTICIPOS]: 500, [TRANSITORIA]: -500 }],
    ['por cobrar', cobrado, null, { [ANTICIPOS]: 500, [TRANSITORIA]: -500 }],
  ])('%s', async (...[, datos, enBancos, esperado]) => {
    expect(netas(await contrariaDe(datos, reapertura(enBancos)))).toEqual(esperado);
  });
});

describe('reabierta antes de armar, la apertura ya trae el anticipo por liquidar', () => {
  it.each([
    ['devolvió', devuelto, { [BANCO]: -1000, [TRANSITORIA]: 1000 }],
    ['se reembolsó', reembolsado, { [BANCO]: 200, [TRANSITORIA]: -200 }],
    ['devolvió y quedó una pérdida', { ...devuelto, ...perdido, devueltoCentavos: 1000 }, undefined],
  ])('%s: solo quita el movimiento del banco', async (...[, datos, esperado]) => {
    const contraria = await contrariaDe(datos, reapertura('con_inverso', ANTES_DE_ARMAR));

    expect(netas(contraria)).toEqual(esperado ?? { [BANCO]: -1000, [TRANSITORIA]: 1000 });
    const texto = contraria.tipo === 'partida' ? contraria.lineas.map(({ descripcion }) => descripcion) : [];
    expect(texto).toContain('Se salda contra Puente de apertura');
  });
});

describe('la clase de una reapertura', () => {
  it('solo con inverso cuenta por fecha, y únicamente en la línea del banco', () => {
    expect(claseDeLaAnulacion(reapertura('con_inverso'))).toBe('por_fecha');
    expect(claseDeLaLinea(reapertura('con_inverso'), BANCO)).toBe('por_fecha');
    expect(claseDeLaLinea(reapertura('con_inverso'), ANTICIPOS)).toBe('retroactiva');
    expect(claseDeLaLinea(reapertura('con_inverso'), undefined)).toBe('por_fecha');
    for (const sin of ['sin_inverso', null]) expect(claseDeLaAnulacion(reapertura(sin))).toBe('retroactiva');
  });

  it('sin inverso lleva el día en que se reabrió y no el de la liquidación', () => {
    expect(diaDeLaAnulacion(reapertura(null), '2026-08-10')).toBe('2026-10-05');
    expect(diaDeLaAnulacion(reapertura('con_inverso'), '2026-10-02')).toBe('2026-10-02');
  });
});
