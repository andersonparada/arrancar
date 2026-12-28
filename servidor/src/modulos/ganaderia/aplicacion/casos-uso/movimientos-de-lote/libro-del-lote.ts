import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { categoriasDeLote, esCategoriaDeCria } from '../../../dominio/categorias.js';
import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { Lote } from '../../../dominio/lote.js';
import type {
  MovimientoDeLote,
  PropiedadesDeMovimiento,
  TipoDeMovimiento,
} from '../../../dominio/movimiento-de-lote.js';
import { mortalidadDelLote } from '../../../dominio/mortalidad-de-lote.js';
import { saldoAl } from '../../../dominio/saldo-diario.js';
import { exigirDesdeElUltimoTraslado } from '../../../dominio/traslados-de-lote.js';
import type { BajaDelMovimiento, LibroDeLoteDto, MovimientoDeLoteDto } from '../../dto/movimiento-de-lote.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

/** Lo que una captura debe haber guardado para reconocer su reintento; sin categoría, cualquiera. */
export interface RenglonEsperado {
  renglon: number;
  loteId: string;
  fecha: string;
  categoria: string | null;
  cabezas: number;
}

export const vigentes = (libro: readonly MovimientoDeLote[]): PropiedadesDeMovimiento[] =>
  libro.map((m) => m.instantanea()).filter((m) => m.estado === 'vigente');

/** Lo que una línea del libro dice de otros documentos: cómo salió la baja y de qué cerda es la camada. */
export interface EnlacesVisibles {
  baja?: BajaDelMovimiento | null;
  madreId?: string | null;
}

export function aDto(
  movimiento: MovimientoDeLote,
  { baja = null, madreId = null }: EnlacesVisibles = {},
): MovimientoDeLoteDto {
  const { id, empresaId, anuladoEn, anuladoPor, ...datos } = movimiento.instantanea();
  const { conteoId, claveDeCaptura, renglon, ...resto } = datos;
  const { retiroProductoId, retiroDeHuevosProductoId, ...visibles } = resto;
  return { ...visibles, baja, madreId, id: id.valor, anuladoEn: anuladoEn?.toISOString() ?? null };
}

function saldosDe(libro: readonly MovimientoDeLote[]): LibroDeLoteDto['saldos'] {
  const anotados = vigentes(libro);
  return [...new Set(anotados.map((m) => m.categoria))]
    .sort()
    .map((categoria) => ({ categoria, cabezas: saldoAl(anotados, undefined, categoria) }))
    .filter((saldo) => saldo.cabezas !== 0);
}

export async function libroDe(
  { movimientos }: Pick<DependenciasDeMovimientos, 'movimientos'>,
  loteId: string,
): Promise<LibroDeLoteDto> {
  const libro = await movimientos.delLote(loteId);
  const mortalidad = mortalidadDelLote(vigentes(libro), await movimientos.muertesPorBaja(loteId));
  const bajas = await movimientos.bajasDelLote(loteId);
  const madres = await movimientos.madresDelLibro(loteId);
  const lineas = libro.map((m) => {
    const { bajaId, partoId } = m.instantanea();
    return aDto(m, { baja: bajas.get(bajaId ?? ''), madreId: madres.get(partoId ?? '') });
  });
  return { movimientos: lineas, saldos: saldosDe(libro), mortalidad };
}

/** Bloquea las filas de los lotes y los devuelve; así dos capturas a la vez no sacan las mismas cabezas. */
export async function lotesBloqueados(
  { lotes, movimientos }: Pick<DependenciasDeMovimientos, 'lotes' | 'movimientos'>,
  loteIds: string[],
): Promise<Lote[]> {
  await movimientos.bloquear([...new Set(loteIds)]);
  const encontrados: Lote[] = [];
  for (const loteId of loteIds) {
    const lote = await loteExistente(lotes, loteId);
    lote.exigirPorCabezas();
    encontrados.push(lote);
  }
  return encontrados;
}

/**
 * @throws LoteCerrado, FechaFutura, PeriodoCerradoEnGanaderia o MovimientoInvalido (antes del inicio del lote).
 * @throws AnteriorAUnTraslado si el lote cambió de finca después de esa fecha.
 */
export async function exigirFechaDelLote(
  operador: Operador,
  dependencias: Pick<DependenciasDeMovimientos, 'reloj' | 'cierre' | 'movimientos'>,
  { lote, fecha }: { lote: Lote; fecha: string },
): Promise<void> {
  lote.exigirAbierto();
  exigirFechaNoFutura(fecha, await dependencias.reloj.hoy(operador), 'Fecha');
  await dependencias.cierre.exigirAbierto(fecha);
  if (fecha < lote.instantanea().fechaDeInicio)
    throw new MovimientoInvalido('La fecha no puede ser anterior al inicio del lote.');
  exigirDesdeElUltimoTraslado(vigentes(await dependencias.movimientos.delLote(lote.id.valor)), fecha);
}

/** @throws MovimientoInvalido si la categoría no es de la especie del lote. */
export function exigirCategoria(lote: Lote, categoria: string): void {
  if (!categoriasDeLote(lote.instantanea().especie).includes(categoria))
    throw new MovimientoInvalido('Esa categoría no es de la especie del lote.');
}

/** @throws MovimientoInvalido si se anota como nacidas unas cabezas que no son crías. */
export function exigirNacimientoDeCrias(
  lote: Lote,
  { tipo, categoria }: { tipo: TipoDeMovimiento; categoria: string },
) {
  if (tipo !== 'nacimiento' || esCategoriaDeCria(lote.instantanea().especie, categoria)) return;
  throw new MovimientoInvalido(
    'Solo las crías nacen. Si ya estaban en la finca, anótelas como inventario inicial; si no, elija otro motivo.',
  );
}

const coincide = (guardado: PropiedadesDeMovimiento, esperado: RenglonEsperado): boolean =>
  guardado.renglon === esperado.renglon &&
  guardado.loteId === esperado.loteId &&
  guardado.fecha === esperado.fecha &&
  guardado.cabezas === esperado.cabezas &&
  (esperado.categoria === null || guardado.categoria === esperado.categoria);

/**
 * Si esa captura ya se guardó (la señal se cortó y la pantalla la reintenta).
 * @throws ClaveDeCapturaReutilizada si la clave guardó otra cosa o la usó otra persona.
 */
export async function yaCapturado(
  operador: Operador,
  { movimientos }: Pick<DependenciasDeMovimientos, 'movimientos'>,
  { clave, renglones }: { clave: string; renglones: RenglonEsperado[] },
): Promise<boolean> {
  const previos = await movimientos.porClave(clave);
  if (previos.length === 0) return false;
  const igual =
    previos.length === renglones.length &&
    previos.every((previo, i) => coincide(previo.movimiento.instantanea(), renglones[i]!)) &&
    previos.every((previo) => previo.registradoPor === operador.usuarioId);
  if (!igual) throw new ClaveDeCapturaReutilizada();
  return true;
}
