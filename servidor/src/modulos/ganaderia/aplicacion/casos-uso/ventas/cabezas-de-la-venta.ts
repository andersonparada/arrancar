import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AnimalesDeVariasFincas } from '../../../dominio/errores-de-traslados.js';
import type { Venta } from '../../../dominio/venta.js';
import type { AvisoDeSalida } from '../../dto/compra.dto.js';
import type { LineaDeLoteVendida, SolicitudDeVenta } from '../../dto/venta.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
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

/** Una baja por venta por cada línea; los lotes se bloquean en orden para que dos ventas a la vez no se traben. */
export async function sacarCabezas(
  { cabezas }: Pick<DependenciasDeVentas, 'cabezas'>,
  operador: Operador,
  { venta, solicitud }: { venta: Venta; solicitud: SolicitudDeVenta },
): Promise<AvisoDeSalida[]> {
  const lineas = [...(solicitud.lineasDeLote ?? [])].sort((a, b) => a.loteId.localeCompare(b.loteId));
  const avisos: AvisoDeSalida[] = [];
  for (const linea of lineas) {
    const registrada = await cabezas.registrar(operador, {
      ...linea,
      fecha: solicitud.fecha,
      tipo: 'venta',
      ventaId: venta.id.valor,
      causa: null,
      detalleDeCausa: null,
      claveDeCaptura: null,
      forzarRetiro: solicitud.forzarRetiro,
    });
    avisos.push(...registrada.avisos);
  }
  return avisos;
}
