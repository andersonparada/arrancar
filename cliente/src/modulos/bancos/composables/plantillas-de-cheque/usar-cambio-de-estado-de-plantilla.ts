import { reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPlantillasDeCheque } from '../../servicios/plantillas-de-cheque.api';
import type { UsoDeVersion } from '../../servicios/tipos-de-plantillas-de-soporte';
import { TITULOS_DE_ESTADO, resumenDeEstado, type AccionDeEstado } from './historia-de-plantillas';

/** Qué base y qué acción espera el motivo en la ventana. */
export interface PedidoDeEstado {
  accion: AccionDeEstado;
  clave: string;
  nombre: string;
  uso: UsoDeVersion;
}

const LLAMADAS: Record<AccionDeEstado, (clave: string, motivo: string) => Promise<unknown>> = {
  inactivar: (clave, motivo) => apiPlantillasDeCheque.inactivar(clave, motivo),
  reactivar: (clave, motivo) => apiPlantillasDeCheque.reactivar(clave, motivo),
  'de-fabrica': (clave, motivo) => apiPlantillasDeCheque.deFabrica(clave, motivo),
};

/**
 * Inactivar, reactivar o volver a la de fábrica una base: cada una publica una versión más y pide el motivo, con el
 * resumen de quién la usa antes de confirmar.
 */
export function usarCambioDeEstadoDePlantilla(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const pedido = ref<PedidoDeEstado | null>(null);
  const motivo = ref('');

  function abrir(nuevo: PedidoDeEstado): void {
    motivo.value = '';
    errores.value = {};
    pedido.value = nuevo;
  }

  const cerrar = (): void => {
    pedido.value = null;
  };

  async function confirmar(): Promise<void> {
    const actual = pedido.value;
    if (!actual) return;
    if (!(await enviar(() => LLAMADAS[actual.accion](actual.clave, motivo.value.trim())))) return;
    avisos.exito(TITULOS_DE_ESTADO[actual.accion].exito);
    cerrar();
    await alTerminar();
  }

  const resumen = (): string =>
    pedido.value ? resumenDeEstado(pedido.value.accion, pedido.value.nombre, pedido.value.uso) : '';

  return reactive({ pedido, motivo, enviando, errores, resumen, abrir, cerrar, confirmar });
}
