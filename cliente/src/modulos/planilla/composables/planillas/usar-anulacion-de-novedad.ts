import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiNovedades, type Novedad } from '../../servicios/novedades.api';

/** Anular una novedad de la planilla en borrador: confirma con el detalle de qué se anula y vuelve a traer la ficha. */
export function usarAnulacionDeNovedad(nombreDeLaPersona: (id: string) => string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();

  async function anular(novedad: Novedad): Promise<void> {
    const aceptado = await avisos.confirmar({
      titulo: 'Anular la novedad',
      mensaje: `Se anula la novedad de ${nombreDeLaPersona(novedad.trabajadorId)} del ${formatearFecha(novedad.fecha)}. Podrá volver a capturarla.`,
      textoConfirmar: 'Anular',
      peligroso: true,
    });
    if (!aceptado) return;
    try {
      await apiNovedades.anular(novedad.id);
      avisos.exito('Novedad anulada.');
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo anular la novedad.');
    }
  }

  return { anular };
}
