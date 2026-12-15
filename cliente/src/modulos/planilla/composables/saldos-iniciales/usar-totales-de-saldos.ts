import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiSaldosIniciales } from '../../servicios/saldos-iniciales.api';
import { SIN_TOTALES } from './totales-de-saldos';

/** Los totales por tipo de provisión de la pantalla de saldos iniciales y su Excel (el cuadre propio de Planilla). */
export function usarTotalesDeSaldos() {
  const avisos = usarAvisos();
  const { datos, cargar } = usarCarga(
    () => apiSaldosIniciales.totales(),
    SIN_TOTALES,
    'No se pudieron cargar los totales de las provisiones.',
  );

  async function exportar(): Promise<void> {
    try {
      guardarArchivo(await apiSaldosIniciales.exportarTotales());
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
    }
  }

  return { totales: datos, recargarTotales: cargar, exportarTotales: exportar };
}
