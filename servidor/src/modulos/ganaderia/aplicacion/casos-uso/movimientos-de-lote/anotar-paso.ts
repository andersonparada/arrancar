import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { exigirSaldoPara } from '../../../dominio/saldo-diario.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { exigirCategoria, exigirFechaDelLote, vigentes } from './libro-del-lote.js';
import { exigirLotesCompatibles } from './lotes-compatibles.js';
import { retiroDelPaso, retirosHeredados, type RetirosDelPaso } from './retiro-del-paso.js';

/** Los dos lotes, ya bloqueados, y lo que pasa del uno al otro. */
export interface PasoPorAnotar {
  origen: Lote;
  destino: Lote;
  fecha: string;
  categoria: string;
  categoriaDestino: string;
  cabezas: number;
  /** La de las dos filas; nula si el reintento se reconoce en otra parte (el destete de camada). */
  claveDeCaptura: string | null;
  /** La camada que se desteta. */
  partoId?: string;
}

type Dependencias = Pick<DependenciasDeMovimientos, 'reloj' | 'cierre' | 'movimientos' | 'retiros'>;

/** La salida del origen y la entrada del destino, unidas por el mismo `parId`. */
function filasDelPaso(operador: Operador, paso: PasoPorAnotar, retiro: RetirosDelPaso | null): MovimientoDeLote[] {
  const { origen, destino, fecha, categoria, categoriaDestino, cabezas, claveDeCaptura, partoId = null } = paso;
  const comun = { fecha, cabezas, claveDeCaptura, partoId, parId: randomUUID(), pesoTotalKg: null, detalle: null };
  const filas = [
    { lote: origen, categoria, tipo: 'paso_salida' as const, renglon: 1 },
    { lote: destino, categoria: categoriaDestino, tipo: 'paso_entrada' as const, renglon: 2 },
  ];
  return filas.map(({ lote, ...fila }) =>
    MovimientoDeLote.registrar(Identificador.desde(operador.empresaId), {
      ...comun,
      ...fila,
      ...(fila.tipo === 'paso_entrada' ? retirosHeredados(retiro) : {}),
      loteId: lote.id.valor,
      localidadId: lote.instantanea().localidadId,
    }),
  );
}

/**
 * Anota en el libro un paso de cabezas entre lotes, o de categoría en el mismo, con los retiros que se llevan.
 * Devuelve el `parId` que une sus dos filas.
 * @throws MovimientoInvalido, LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia, AnteriorAUnTraslado,
 *   SaldoDeLoteInsuficiente, PasoAntesDeUnaAplicacion o PasoSinRetiro.
 */
export async function anotarPaso(operador: Operador, dependencias: Dependencias, paso: PasoPorAnotar): Promise<string> {
  const { origen, destino, fecha, categoria, categoriaDestino, cabezas } = paso;
  exigirLotesCompatibles({ origen, destino }, { categoria, categoriaDestino });
  await exigirFechaDelLote(operador, dependencias, { lote: origen, fecha });
  await exigirFechaDelLote(operador, dependencias, { lote: destino, fecha });
  exigirCategoria(destino, categoriaDestino);
  const libro = vigentes(await dependencias.movimientos.delLote(origen.id.valor));
  exigirSaldoPara(libro, { fecha, categoria, cabezas, tipo: 'paso_salida' });
  const retiro = await retiroDelPaso(dependencias, { origen, destino, libro }, { fecha, cabezas });
  const filas = filasDelPaso(operador, paso, retiro);
  await dependencias.movimientos.agregar(filas);
  return filas[0]!.instantanea().parId!;
}
