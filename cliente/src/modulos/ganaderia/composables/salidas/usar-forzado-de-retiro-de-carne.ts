import { ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { CODIGO_DE_ANIMAL_EN_RETIRO, type ForzadoEscrito } from './forzado-de-retiro';

/**
 * Si el servidor rechaza vender, consumir o donar un animal en retiro de carne y la persona tiene el permiso de forzar,
 * la pantalla pide el motivo (queda en la auditoría). Los demás ven el mensaje del servidor y no pueden seguir.
 */
export function usarForzadoDeRetiroDeCarne(edicion: Ref<ForzadoEscrito>) {
  const sesion = usarSesion();
  const mensajeDeRetiro = ref('');

  /**
   * Corre la acción; si el servidor dice que hay animales en retiro y la persona puede forzar, deja la pantalla
   * pidiendo el motivo y devuelve `null` en lugar del error.
   */
  async function intentar<T>(pedir: () => Promise<T>): Promise<T | null> {
    try {
      return await pedir();
    } catch (error) {
      const esDeRetiro = error instanceof ErrorApi && error.codigo === CODIGO_DE_ANIMAL_EN_RETIRO;
      if (!esDeRetiro || !sesion.puede('ganaderia.retiros.forzar')) throw error;
      mensajeDeRetiro.value = error.message;
      edicion.value.pideForzar = true;
      return null;
    }
  }

  function reiniciar(): void {
    mensajeDeRetiro.value = '';
    edicion.value.pideForzar = false;
    edicion.value.motivoDeForzado = '';
  }

  return { mensajeDeRetiro, intentar, reiniciar };
}
