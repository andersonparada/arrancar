import { computed, onMounted, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiCompensaciones, type ReporteDeCompensaciones } from '../../servicios/compensaciones.api';
import { usarClientesDelFiltro } from './usar-clientes-del-filtro';

/** «Compensaciones por período»: sin fechas, el servidor toma su período de costumbre y dice cuál fue. */
export function usarReporteDeCompensaciones() {
  const filtros = reactive({ desde: '', hasta: '', clienteId: null as string | null });
  const reporte = ref<ReporteDeCompensaciones | null>(null);
  const { enviando: cargando, errores, enviar } = usarFormulario();
  const consulta = () => ({
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
    clienteId: filtros.clienteId ?? undefined,
  });

  async function ver(): Promise<void> {
    await enviar(async () => {
      reporte.value = await apiCompensaciones.reporte(consulta());
    });
  }

  async function exportar(): Promise<void> {
    try {
      guardarArchivo(await apiCompensaciones.exportarReporte(consulta()));
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
    }
  }

  onMounted(ver);
  const hayFilas = computed(() => !!reporte.value?.filas.length);
  return { filtros, reporte, cargando, errores, hayFilas, ver, exportar, clientes: usarClientesDelFiltro() };
}
