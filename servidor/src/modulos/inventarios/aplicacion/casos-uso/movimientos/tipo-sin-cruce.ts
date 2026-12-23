import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { TipoDeInventarioDistinto } from '../../errores-de-costo.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';

/** El tipo con el que salió del artículo lo que la anulación le devolvería; nulo si no le devuelve existencia. */
function tipoQueVuelve(movimientos: readonly MovimientoDelKardex[], articuloId: string) {
  const propios = movimientos.filter((m) => m.articuloId === articuloId);
  const neto = propios.reduce((suma, m) => suma + m.cantidad, 0n);
  return neto < 0n ? propios.find((m) => m.cantidad < 0n)?.tipoDeInventario : undefined;
}

/**
 * Con Contabilidad activa, anular no puede devolver a un artículo sin existencias algo del tipo que ya no tiene: el
 * inventario de ese tipo se quedaría con saldo para siempre (§CT-INV-b.7). Con existencia del tipo nuevo sí se puede:
 * el recálculo lo arrastra. Se llama con los artículos ya bloqueados.
 * @throws TipoDeInventarioDistinto
 */
export async function exigirTipoSinCruce(
  dependencias: DependenciasDelKardex,
  operador: Operador,
  movimientos: readonly MovimientoDelKardex[],
): Promise<void> {
  if ((await dependencias.politicaContable.deAjustes(operador)).ajusteDeLoSalido === null) return;
  const ids = [...new Set(movimientos.map((m) => m.articuloId))];
  for (const articulo of await dependencias.catalogos.articulos(ids)) {
    const tipo = tipoQueVuelve(movimientos, articulo.id);
    if (!tipo || tipo === articulo.tipoDeInventario) continue;
    const vigentes = await dependencias.almacen.movimientosVigentes(articulo.id);
    const existencia = vigentes.reduce((suma, m) => suma + m.cantidad, 0n);
    if (existencia === 0n) throw new TipoDeInventarioDistinto(tipo, articulo.tipoDeInventario);
  }
}
