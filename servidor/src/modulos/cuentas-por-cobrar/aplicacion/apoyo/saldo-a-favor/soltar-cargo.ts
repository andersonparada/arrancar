import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LibroDeVentasProcesado } from '../../puertos/puertos-de-aplicaciones.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

export interface PiezasParaSoltar {
  documentos: RepositorioDeDocumentos;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
}

/** Si el cargo se quedó sin movimientos, Libro de ventas lo vuelve a tener como pendiente. */
export async function soltarCargo(piezas: PiezasParaSoltar, operador: Operador, cargoId: string): Promise<void> {
  const cargo = await piezas.documentos.buscarPorId(cargoId, true);
  if (!cargo || cargo.estado !== 'vigente' || !cargo.documentoId) return;
  if (!(await piezas.movimientos.tieneMovimientosVigentes(cargo))) {
    await piezas.libro.marcar(operador, cargo.documentoId, false);
  }
}
