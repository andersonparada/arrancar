import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos, type Renglon } from '../../servicios/presupuestos.api';
import { cambioNuevo, solicitudDeCambio, type EdicionDeCambio } from './cambio';

const HECHO = { ampliacion: 'Ampliado.', reduccion: 'Reducido.', traslado: 'Trasladado.' };

/** La ventana para ampliar, reducir o trasladar un renglón de un presupuesto en uso. */
export function usarCambios(presupuestoId: string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeCambio>(cambioNuevo());

  function abrir(renglon: Renglon): void {
    errores.value = {};
    edicion.value = cambioNuevo(renglon);
  }
  const cerrar = () => (edicion.value = cambioNuevo());

  async function guardar(): Promise<void> {
    const solicitud = solicitudDeCambio(edicion.value);
    const bien = await enviar(() => apiPresupuestos.cambiar(presupuestoId, solicitud));
    // Si falló pudo haber entrado y perderse la respuesta: se relee para que se vea.
    if (!bien) return recargar();
    avisos.exito(HECHO[solicitud.clase]);
    cerrar();
    await recargar();
  }

  const exigeMotivo = () => sesion.config('presupuestos.cambios.exigir_motivo', false);
  return { edicion, enviando, errores, exigeMotivo, abrir, cerrar, guardar };
}
