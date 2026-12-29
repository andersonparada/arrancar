import { ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiLotes, type ParaAnotar } from '../../servicios/lotes.api';
import { loteNuevo, type EdicionDeLote } from './edicion-de-lote';
import { loteInicial } from './opciones-iniciales';
import { usarGuardadoDeLote } from './usar-guardado-de-lote';
import { usarPropuesta } from './usar-propuesta';

const SIN_OPCIONES: ParaAnotar = { hoy: '', recetas: [], bodegas: [], ultima: null };

/** «Hice un lote»: lo que se ofrece, lo que ya viene lleno y el guardado. */
export function usarHiceUnLote() {
  const {
    datos: opciones,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiLotes.paraAnotar(), SIN_OPCIONES, 'No se pudieron traer las recetas.');
  const edicion = ref<EdicionDeLote>(loteNuevo(crypto.randomUUID(), ''));
  const { propuesta, errorDePropuesta, errorDeFecha, actualizar, olvidar, alDia } = usarPropuesta(edicion);
  const guardado = usarGuardadoDeLote({ edicion, propuesta, actualizar, alDia });
  watch(opciones, (traidas) => (edicion.value = loteInicial(traidas, edicion.value.claveDeCaptura)));
  watch(
    () => edicion.value.recetaId,
    () => (guardado.preguntas.value = null),
  );

  /** Vuelve a empezar, con las bodegas y la receta del lote que se acaba de anotar. */
  async function otro(): Promise<void> {
    guardado.guardado.value = null;
    olvidar();
    edicion.value = loteNuevo(crypto.randomUUID(), '');
    await cargar();
  }

  const traida = { propuesta, errorDePropuesta, errorDeFecha };
  return { opciones, cargando, fallo, edicion, ...traida, otro, ...guardado };
}

export type HiceUnLote = ReturnType<typeof usarHiceUnLote>;
