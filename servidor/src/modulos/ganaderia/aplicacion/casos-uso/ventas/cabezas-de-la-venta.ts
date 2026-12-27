import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AnimalesDeVariasFincas } from '../../../dominio/errores-de-traslados.js';
import { VentaInvalida } from '../../../dominio/errores-de-salidas.js';
import { exigirClaveConCabezas } from '../../../dominio/reglas-de-compras-y-ventas.js';
import type { Venta } from '../../../dominio/venta.js';
import type { AvisoDeSalida } from '../../dto/compra.dto.js';
import type { LineaDeLoteVendida, SolicitudDeVenta } from '../../dto/venta.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import { capturaDeDocumento } from '../movimientos-de-lote/captura-de-documento.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

/** @throws AnimalesDeVariasFincas si los lotes son de varias fincas. */
export async function fincaDeLosLotes(
  { lotes }: Pick<DependenciasDeVentas, 'lotes'>,
  lineas: LineaDeLoteVendida[],
): Promise<string> {
  const fincas = new Set<string>();
  for (const { loteId } of lineas) fincas.add((await loteExistente(lotes, loteId)).instantanea().localidadId);
  const [finca] = [...fincas];
  if (fincas.size !== 1 || finca === undefined)
    throw new AnimalesDeVariasFincas('Las cabezas de una venta salen de una misma finca.');
  return finca;
}

/** El orden en que se sacan y se numeran: por lote, para que dos ventas a la vez no se traben. */
const enOrden = ({ lineasDeLote }: SolicitudDeVenta): LineaDeLoteVendida[] =>
  [...(lineasDeLote ?? [])].sort((a, b) => a.loteId.localeCompare(b.loteId));

/**
 * La venta que ya guardó esta captura, cuando la señal se cortó y la pantalla la repite.
 * @throws VentaInvalida si lleva cabezas sin clave; ClaveDeCapturaReutilizada si la clave guardó otra cosa.
 */
export async function ventaYaRegistrada(
  dependencias: Pick<DependenciasDeVentas, 'lotes' | 'movimientos' | 'repositorioDeBajas'>,
  operador: Operador,
  solicitud: SolicitudDeVenta,
): Promise<string | null> {
  const lineas = enOrden(solicitud);
  if (lineas.length === 0 || solicitud.animalIds.length > 0) return null;
  const clave = exigirClaveConCabezas(solicitud.claveDeCaptura, VentaInvalida);
  const captura = { clave, fecha: solicitud.fecha, lineas };
  const previo = await capturaDeDocumento(operador, dependencias, captura);
  if (!previo) return null;
  const baja = previo.bajaId && (await dependencias.repositorioDeBajas.buscar(Identificador.desde(previo.bajaId)));
  const ventaId = baja ? baja.instantanea().ventaId : null;
  if (!ventaId) throw new ClaveDeCapturaReutilizada();
  return ventaId;
}

/** Una baja por venta por cada línea, numerada con la clave de la captura. */
export async function sacarCabezas(
  { cabezas }: Pick<DependenciasDeVentas, 'cabezas'>,
  operador: Operador,
  { venta, solicitud }: { venta: Venta; solicitud: SolicitudDeVenta },
): Promise<AvisoDeSalida[]> {
  const avisos: AvisoDeSalida[] = [];
  for (const [i, linea] of enOrden(solicitud).entries()) {
    const registrada = await cabezas.registrar(operador, {
      ...linea,
      fecha: solicitud.fecha,
      tipo: 'venta',
      ventaId: venta.id.valor,
      causa: null,
      detalleDeCausa: null,
      claveDeCaptura: solicitud.claveDeCaptura ?? null,
      renglon: i + 1,
      forzarRetiro: solicitud.forzarRetiro,
    });
    avisos.push(...registrada.avisos);
  }
  return avisos;
}
