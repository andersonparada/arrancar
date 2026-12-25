import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportes, type ConsultaDeReporte } from '../servicios/reportes.api';

/** El botón «Exportar a Excel» de un reporte: si se ofrece, si está bajando y bajarlo con los filtros que se ven. */
export function usarExportacionDeReporte(reporte: string) {
  const avisos = usarAvisos();
  const puedeExportar = usarSesion().puede('contabilidad.reportes.exportar');
  const exportando = ref(false);

  async function exportar(consulta: ConsultaDeReporte | null): Promise<void> {
    if (!consulta) return;
    exportando.value = true;
    try {
      guardarArchivo(await apiReportes.exportar(reporte, consulta));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo exportar el reporte.');
    } finally {
      exportando.value = false;
    }
  }

  return { puedeExportar, exportando, exportar };
}
