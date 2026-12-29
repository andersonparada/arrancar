import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiIntereses, type InteresesCorridos } from '../../servicios/intereses.api';
import { apiReportesDeCartera } from '../../servicios/reportes-de-cartera.api';

/** Los clientes por nombre, para entrar a los intereses y pactos de uno (también de uno sin nada vencido). */
function usarClientesConIntereses() {
  const router = useRouter();
  const clientes = usarCarga(() => apiReportesDeCartera.clientes(), [], 'No se pudo cargar la lista de clientes.');
  const opciones = computed(() => [
    { valor: null as string | null, texto: 'Elija un cliente' },
    ...clientes.datos.value.map(({ id, nombre }) => ({ valor: id as string | null, texto: nombre })),
  ]);
  const verCliente = (clienteId: string | null | undefined) => {
    if (clienteId) void router.push({ name: 'cuentas-por-cobrar.intereses.cliente', params: { clienteId } });
  };
  return { opciones, verCliente };
}

/** El reporte de intereses corridos sin documentar a una fecha, y su salida a Excel. */
export function usarInteresesCorridos() {
  const avisos = usarAvisos();
  const { puede } = usarSesion();
  const hasta = ref('');
  const carga = usarCarga<InteresesCorridos | null>(
    () => apiIntereses.corridos(hasta.value || undefined),
    null,
    'No se pudo armar el reporte.',
  );
  const { opciones, verCliente } = usarClientesConIntereses();

  async function exportar(): Promise<void> {
    try {
      guardarArchivo(await apiIntereses.exportarCorridos(hasta.value || undefined));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo exportar.');
    }
  }

  const puedeExportar = puede('cuentas-por-cobrar.intereses.exportar');
  return reactive({ carga, hasta, exportar, verCliente, opciones, puedeExportar });
}
