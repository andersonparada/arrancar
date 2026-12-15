import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { FichaDeTrabajador } from '../../servicios/trabajadores.api';

/** Los avisos de la condición que guardó el servidor (salario bajo el mínimo…): no impiden guardar, pero hay que verlos. */
export function avisarDeLaCondicion(ficha: FichaDeTrabajador): void {
  const avisos = usarAvisos();
  for (const aviso of ficha.avisosDeCondicion ?? []) avisos.info(aviso.mensaje);
}

/**
 * Una ventana de la ficha que cambia algo del trabajador: se abre con sus datos, se guarda con errores por campo, avisa
 * y, al terminar, vuelve a traer la ficha. `alGuardar` manda el cambio al servidor.
 */
export function usarCambioConVentana<E extends { abierta: boolean }>(
  cerrada: () => E,
  alGuardar: (edicion: E) => Promise<unknown>,
  despues: { exito: string; recargar: () => Promise<void> },
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<E>(cerrada());

  function abrir(nueva: E): void {
    edicion.value = nueva;
    errores.value = {};
  }

  function cerrar(): void {
    edicion.value.abierta = false;
  }

  async function guardar(): Promise<void> {
    if (!(await enviar(() => alGuardar(edicion.value)))) return;
    avisos.exito(despues.exito);
    cerrar();
    await despues.recargar();
  }

  return { edicion, enviando, errores, abrir, cerrar, guardar };
}

/** Un campo de la edición de una ventana como referencia editable (para `v-model` y los composables que la usan). */
export function campoDeLaVentana<E, K extends keyof E>(edicion: Ref<E>, campo: K) {
  return computed({
    get: () => edicion.value[campo],
    set: (nuevo) => (edicion.value[campo] = nuevo),
  });
}
