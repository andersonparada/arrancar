/**
 * Lo que cuesta un registro con fecha anterior que cambia muchas salidas, cada una en su documento (B-P6 de CT-INV-b):
 * cuántas consultas hace y cuánto tarda, en total y dentro de Contabilidad (que retiene el candado de la empresa).
 */
import { performance } from 'node:perf_hooks';
import pg from 'pg';
import { expect, vi } from 'vitest';
import { AtenderRecalculoDeInsumos } from '../../modulos/cultivos/aplicacion/casos-uso/aplicaciones/atender-recalculo-de-insumos.js';
import { ProcesarEventos } from '../../modulos/contabilidad/aplicacion/casos-uso/hechos/procesar-eventos.js';
import { haceDias } from './escenario-de-documentos.js';
import type { EscenarioDeHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { crearArticulo, entrada, salida } from './escenario-de-kardex.js';

export interface Medicion {
  consultasEnContabilidad: number;
  consultasEnTotal: number;
  msEnTotal: number;
  /** Desde que Contabilidad empieza (toma el candado) hasta que la operación termina y lo suelta. */
  msConElCandado: number;
  msEnContabilidad: number;
  /** Lo que tarda Cultivos en registrar sus recálculos, sin la parte de Contabilidad que dispara. */
  msEnCultivos: number;
}

const creado = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);

async function articuloConSalidas(h: EscenarioDeHechosDeInventarios, salidas: number): Promise<string> {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  creado(
    await entradaConFecha(h, { articuloId, cantidad: String(salidas), costoTotal: `${salidas * 10}.00`, dias: 20 }),
  );
  for (let i = 0; i < salidas; i += 1) {
    const renglones = [{ articuloId, cantidad: '1' }];
    creado(await salida(h.propietario, h.e, { bodegaId: h.e.bodegaId, fecha: haceDias(10), renglones }));
  }
  return articuloId;
}

function entradaConFecha(
  h: EscenarioDeHechosDeInventarios,
  { dias, ...renglon }: { articuloId: string; cantidad: string; costoTotal: string; dias: number },
) {
  const datos = { bodegaId: h.e.bodegaId, fecha: haceDias(dias), causa: 'otra', renglones: [renglon] };
  return entrada(h.propietario, datos);
}

/** El tiempo de Cultivos, restando lo que Contabilidad tardó dentro de él. */
function medirCultivos(medicion: Medicion) {
  const atender = AtenderRecalculoDeInsumos.prototype.ejecutar;
  return vi.spyOn(AtenderRecalculoDeInsumos.prototype, 'ejecutar').mockImplementation(async function (
    this: AtenderRecalculoDeInsumos,
    ...args
  ) {
    const desde = performance.now();
    const contabilidadAntes = medicion.msEnContabilidad;
    await atender.apply(this, args);
    medicion.msEnCultivos += performance.now() - desde - (medicion.msEnContabilidad - contabilidadAntes);
  });
}

/** Cuenta las consultas y toma el tiempo de Contabilidad y de Cultivos mientras corre `trabajo`. */
export async function medir(trabajo: () => Promise<unknown>): Promise<Medicion> {
  let dentro = false;
  let inicio = 0;
  const medicion = {
    consultasEnContabilidad: 0,
    consultasEnTotal: 0,
    msEnTotal: 0,
    msConElCandado: 0,
    msEnContabilidad: 0,
    msEnCultivos: 0,
  };
  const consultar = pg.Client.prototype.query as (...args: unknown[]) => unknown;
  const consultas = vi.spyOn(pg.Client.prototype, 'query').mockImplementation(function (this: pg.Client, ...args) {
    medicion.consultasEnTotal += 1;
    if (dentro) medicion.consultasEnContabilidad += 1;
    return consultar.apply(this, args) as never;
  });
  const procesar = ProcesarEventos.prototype.ejecutar;
  const hechos = vi.spyOn(ProcesarEventos.prototype, 'ejecutar').mockImplementation(async function (
    this: ProcesarEventos,
    ...args
  ) {
    dentro = true;
    inicio ||= performance.now();
    const desde = performance.now();
    await procesar.apply(this, args);
    medicion.msEnContabilidad += performance.now() - desde;
    dentro = false;
  });
  const cultivos = medirCultivos(medicion);
  const desde = performance.now();
  await trabajo();
  medicion.msEnTotal = performance.now() - desde;
  medicion.msConElCandado = performance.now() - inicio;
  consultas.mockRestore();
  hechos.mockRestore();
  cultivos.mockRestore();
  return medicion;
}

/** Arma las salidas y mide el registro con fecha anterior que les cambia el costo a todas. */
export async function medirRecalculo(h: EscenarioDeHechosDeInventarios, salidas: number): Promise<Medicion> {
  const articuloId = await articuloConSalidas(h, salidas);
  const atrasada = { articuloId, cantidad: String(salidas), costoTotal: `${salidas * 30}.00`, dias: 15 };
  return medir(async () => creado(await entradaConFecha(h, atrasada)));
}
