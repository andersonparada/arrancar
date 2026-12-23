import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLabores } from '../../servicios/labores.api';
import type { Labor } from '../../servicios/labores.tipos';
import { datosDeLabor, edicionDeLabor, edicionDeLaborNueva, type EdicionDeLabor } from './edicion-de-labor';
import { opcionesDeDestino } from './opciones-de-labor';

/** La ventana de una labor nueva o que se corrige. */
export function usarVentanaDeLabor(alGuardar: (labor: Labor) => unknown) {
  const edicion = ref<EdicionDeLabor | null>(null);
  const { enviando, errores, enviar } = usarFormulario();
  const destinos = opcionesDeDestino(usarSesion().moduloActivo('cultivos'));

  function abrir(labor: Labor | null): void {
    errores.value = {};
    edicion.value = labor ? edicionDeLabor(labor) : edicionDeLaborNueva();
  }

  async function guardar(): Promise<void> {
    const actual = edicion.value;
    if (!actual) return;
    let guardada: Labor | null = null;
    const aceptada = await enviar(async () => {
      const datos = datosDeLabor(actual);
      guardada = actual.id ? await apiLabores.actualizar(actual.id, datos) : await apiLabores.crear(datos);
    });
    if (!aceptada || !guardada) return;
    usarAvisos().exito(actual.id ? 'Labor actualizada.' : 'Labor creada.');
    edicion.value = null;
    await alGuardar(guardada);
  }

  return { edicion, enviando, errores, destinos, abrir, guardar, cerrar: () => (edicion.value = null) };
}

export type VentanaDeLaborEnUso = ReturnType<typeof usarVentanaDeLabor>;
