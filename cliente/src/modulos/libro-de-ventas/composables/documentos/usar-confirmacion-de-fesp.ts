import { ref } from 'vue';
import { errorDelMotivoDeFesp, motivoDeFesp } from './confirmacion-de-fesp';

/** La ventana que pide el motivo cuando el servidor exige confirmar la factura especial de una persona jurídica. */
export function usarConfirmacionDeFesp() {
  const abierta = ref(false);
  const motivo = ref('');
  const error = ref<string | null>(null);

  function abrir(): void {
    error.value = null;
    abierta.value = true;
  }

  function cerrar(): void {
    abierta.value = false;
  }

  /** El motivo listo para mandar, o `null` si no sirve (y deja el error a la vista). */
  function motivoConfirmado(): string | null {
    error.value = errorDelMotivoDeFesp(motivo.value);
    return motivoDeFesp(motivo.value);
  }

  return { abierta, motivo, error, abrir, cerrar, motivoConfirmado };
}
