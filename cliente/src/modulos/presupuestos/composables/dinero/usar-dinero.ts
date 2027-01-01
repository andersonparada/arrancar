import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiDinero, type DineroPorMes } from '../../servicios/dinero.api';
import { atrasadosDe, tarjetasDeMes } from './meses-de-dinero';
import { respuestaDe } from './respuesta';

export const OPCIONES_DE_PLAZO = [
  { valor: '6', texto: '6 meses' },
  { valor: '12', texto: '12 meses' },
  { valor: '24', texto: '24 meses' },
];

function usarExcel(meses: () => number) {
  const avisos = usarAvisos();
  return async (): Promise<void> => {
    try {
      guardarArchivo(await apiDinero.exportar(meses()));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
    }
  };
}

/** Lo de «Dinero por mes». Al marcar algo se vuelve a traer sin vaciar la pantalla. */
export function usarDinero() {
  const plazo = ref('12');
  const carga = usarCarga(
    () => apiDinero.obtener(Number(plazo.value)),
    null as DineroPorMes | null,
    'No se pudo cargar el dinero por mes.',
  );
  watch(plazo, carga.cargar);
  const dinero = carga.datos;

  return {
    plazo,
    dinero,
    cargar: carga.cargar,
    cargando: carga.cargando,
    fallo: carga.fallo,
    respuesta: computed(() => (dinero.value ? respuestaDe(dinero.value) : null)),
    tarjetas: computed(() => (dinero.value ? tarjetasDeMes(dinero.value) : [])),
    porResponder: computed(() => atrasadosDe(dinero.value?.porResponder ?? [])),
    sinConfirmar: computed(() => atrasadosDe(dinero.value?.sinConfirmar ?? [])),
    exportar: usarExcel(() => Number(plazo.value)),
  };
}
