import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiConteos, type FichaDeConteo } from '../../servicios/conteos.api';
import { alcanceValido } from './alcance-de-conteo';
import { usarLlamada } from './usar-llamada';
import { conteoNuevo, datosDeConteo, type EdicionDeConteo, queFaltaParaAbrirConteo } from './edicion-de-conteo';

/** Con una sola finca, queda elegida. */
function elegirLaUnicaFinca(fincas: OpcionDeRegistro[], edicion: EdicionDeConteo): void {
  const unicas = fincas.filter((finca) => finca.valor !== null);
  if (unicas.length === 1 && !edicion.localidadId) edicion.localidadId = unicas[0]?.valor ?? null;
}

/** Un conteo por abrir: responsable el usuario y el alcance que la empresa tiene por omisión. */
function nueva(sesion: ReturnType<typeof usarSesion>): EdicionDeConteo {
  const alcance = alcanceValido(sesion.config('ganaderia.conteos.alcance_predeterminado', 'finca'));
  return conteoNuevo(sesion.usuario?.nombre ?? '', undefined, alcance);
}

/**
 * La ventana de abrir un conteo. Con una sola finca queda elegida; al abrir avisa con la ficha del conteo nuevo para
 * llevar al operador directo a contar.
 */
export function usarAperturaDeConteo(fincas: Ref<OpcionDeRegistro[]>, alAbrir: (conteo: FichaDeConteo) => void) {
  const sesion = usarSesion();
  const { enviando, errores, llamar } = usarLlamada();
  const abierta = ref(false);
  const edicion = ref(nueva(sesion));

  watch([fincas, abierta], () => elegirLaUnicaFinca(fincas.value, edicion.value));

  function abrir(): void {
    edicion.value = { ...nueva(sesion), localidadId: edicion.value.localidadId };
    errores.value = {};
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    const datos = datosDeConteo(edicion.value);
    if (!datos) return;
    const abierto = await llamar(() => apiConteos.abrir(datos));
    if (!abierto) return;
    usarAvisos().exito('Conteo abierto: ya puede contar.');
    abierta.value = false;
    alAbrir(abierto);
  }

  const falta = computed(() => queFaltaParaAbrirConteo(edicion.value));
  return { abierta, edicion, enviando, errores, abrir, guardar, falta };
}
