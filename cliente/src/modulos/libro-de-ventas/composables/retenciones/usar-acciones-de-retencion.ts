import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRetenciones, type RetencionRecibida } from '../../servicios/retenciones.api';
import { VENTANA_DE_AJUSTE, VENTANA_DE_ANULACION_DE_RETENCION, VENTANA_DE_PERIODO } from '../../textos-de-retenciones';
import {
  edicionDeAccionAbierta,
  edicionDeAccionVacia,
  erroresDeAccion,
  type AccionDeRetencion,
  type EdicionDeAccion,
} from './acciones-de-retencion';
import { constanciaPorLeer } from './cambio-de-periodo';
import { usarFechaDeConstancia } from './usar-fecha-de-constancia';

const EXITOS: Record<AccionDeRetencion, string> = {
  ajustar: VENTANA_DE_AJUSTE.exito,
  periodo: VENTANA_DE_PERIODO.exito,
  anular: VENTANA_DE_ANULACION_DE_RETENCION.exito,
};

function pedir(edicion: EdicionDeAccion, retencion: RetencionRecibida) {
  const motivo = edicion.motivo.trim();
  if (edicion.accion === 'ajustar') return apiRetenciones.ajustar(retencion.id, sinMiles(edicion.monto.trim()), motivo);
  if (edicion.accion === 'periodo') return apiRetenciones.cambiarPeriodo(retencion.id, `${edicion.periodo}-01`, motivo);
  return apiRetenciones.anular(retencion.id, motivo);
}

/** La ventana y sus errores: abrir con lo que la retención ya tiene y quitar cada error al corregirlo. */
function usarVentana(errores: Ref<Record<string, string>>) {
  const edicion = ref<EdicionDeAccion>(edicionDeAccionVacia());
  const constancia = usarFechaDeConstancia();
  for (const campo of ['motivo', 'monto', 'periodo'] as const) {
    quitarErrorAlCambiar(errores, campo, () => edicion.value[campo]);
  }
  return {
    edicion,
    constancia,
    abrir: (retencion: RetencionRecibida, accion: AccionDeRetencion): void => {
      edicion.value = edicionDeAccionAbierta(retencion, accion);
      errores.value = {};
      void constancia.leer(constanciaPorLeer(retencion, accion));
    },
    cerrar: (): void => {
      edicion.value = edicionDeAccionVacia();
      void constancia.leer(null);
    },
  };
}

/**
 * Ajustar el monto, cambiar el período o anular una retención: una sola ventana con su motivo. Al terminar bien
 * cierra, avisa lo que el servidor dijo y llama a `alTerminar` (para volver a pedir la lista).
 */
export function usarAccionesDeRetencion(alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, constancia, abrir, cerrar } = usarVentana(errores);

  async function guardar(): Promise<void> {
    const { retencion, accion } = edicion.value;
    errores.value = erroresDeAccion(edicion.value);
    if (!retencion || Object.keys(errores.value).length > 0) return;
    let delServidor: string[] = [];
    const bien = await enviar(async () => {
      delServidor = (await pedir(edicion.value, retencion)).avisos;
    });
    if (!bien) return;
    cerrar();
    usarAvisos().exito(EXITOS[accion]);
    delServidor.forEach((aviso) => usarAvisos().info(aviso));
    await alTerminar();
  }

  const abierta = computed(() => edicion.value.retencion !== null);
  return { edicion, constancia, abierta, enviando, errores, abrir, cerrar, guardar };
}
