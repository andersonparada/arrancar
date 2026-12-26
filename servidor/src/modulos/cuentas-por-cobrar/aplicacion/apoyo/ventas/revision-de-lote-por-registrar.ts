import { estaVencido, type LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import { LotePorRegistrarNoAdmitido, SoloQuedanLotesVencidos } from '../../../dominio/errores-de-descarga.js';
import { VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';

export interface LotesPorRegistrar {
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  bodegaId: string;
  fecha: string;
  lineas: readonly LineaPorDescargar[];
}

/**
 * «El lote no está en la lista»: la cosecha o la compra de hoy que aún no se registra. Se ofrece aunque haya otros lotes
 * vigentes o ninguno, pero nunca si lo único que queda está vencido.
 * @throws LotePorRegistrarNoAdmitido, SoloQuedanLotesVencidos o VentaInvalida si el artículo no maneja lotes.
 */
export async function exigirLotePorRegistrar(
  inventarios: LecturasDeInventarios,
  { sinExistencia, bodegaId, fecha, lineas }: LotesPorRegistrar,
): Promise<void> {
  if (lineas.length === 0) return;
  if (sinExistencia === 'bloquear') throw new LotePorRegistrarNoAdmitido(lineas[0]!.descripcion);
  const ids = [...new Set(lineas.map((linea) => linea.articuloId!))];
  const articulos = await inventarios.existenciasDe(bodegaId, ids);
  for (const linea of lineas) {
    const articulo = articulos.find((candidato) => candidato.articuloId === linea.articuloId);
    if (!articulo?.manejaLotes) throw new VentaInvalida(`«${linea.descripcion}» no lleva lote.`);
    const conExistencia = articulo.lotes.filter((lote) => Number(lote.disponible) > 0);
    if (conExistencia.length > 0 && conExistencia.every((lote) => estaVencido(lote.fechaDeVencimiento, fecha))) {
      throw new SoloQuedanLotesVencidos(linea.descripcion);
    }
  }
}
