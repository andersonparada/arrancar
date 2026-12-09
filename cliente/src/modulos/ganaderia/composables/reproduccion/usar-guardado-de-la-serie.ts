import { computed, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import type { ActividadDeManga } from './actividades-de-manga';
import {
  envioDeLaActividad,
  queFaltaParaLaActividad,
  type ContextoDeActividad,
  type EdicionDeActividad,
} from './captura-de-actividad';
import { edicionParaElSiguiente, registrar } from './registrar-en-la-manga';
import type { usarAnimalDeLaSerie } from './usar-animal-de-la-serie';
import type { HechoDeLaManga, usarHechosDeLaManga } from './usar-hechos-de-la-manga';

export type DetalleDeLaSerie = Omit<ContextoDeActividad, 'animal' | 'clave'>;

/** Lo que el guardado necesita saber de la serie en curso. */
export interface EstadoDeLaSerie {
  actividad: Ref<ActividadDeManga | null>;
  edicion: Ref<EdicionDeActividad>;
  turno: ReturnType<typeof usarAnimalDeLaSerie>;
  lista: ReturnType<typeof usarHechosDeLaManga>;
  detalle: () => DetalleDeLaSerie;
}

/** Lo que falta para tocar «Siguiente», dicho como una instrucción; vacío si ya se puede. */
function usarFaltaDeLaSerie(estado: EstadoDeLaSerie) {
  const { actividad, edicion, turno, detalle } = estado;
  return computed(() =>
    actividad.value
      ? queFaltaParaLaActividad(actividad.value, turno.elegidoConRotulo(), {
          detalle: detalle(),
          edicion: edicion.value,
        })
      : '',
  );
}

/** «Siguiente»: revisa lo escrito, guarda el registro del animal elegido y deja todo listo para el próximo. */
export function usarGuardadoDeLaSerie(estado: EstadoDeLaSerie) {
  const { actividad, edicion, turno, lista, detalle } = estado;
  const elegido = turno.elegidoConRotulo;
  const { enviando, errores, enviar } = usarFormulario();
  const unidad = usarUnidadDePeso();

  async function guardar(): Promise<boolean> {
    const animal = elegido();
    if (!actividad.value || !animal) return false;
    const envio = envioDeLaActividad(actividad.value, edicion.value, { ...detalle(), animal, clave: turno.clave() });
    if ('errores' in envio) {
      errores.value = envio.errores;
      return false;
    }
    const hechos: HechoDeLaManga[] = [];
    if (!(await enviar(async () => hechos.push(await registrar(envio.datos, animal.rotulo, unidad.mostrar))))) {
      return false;
    }
    lista.agregar(hechos[0] as HechoDeLaManga);
    edicion.value = edicionParaElSiguiente(edicion.value);
    turno.limpiar();
    return true;
  }

  return { enviando, errores, falta: usarFaltaDeLaSerie(estado), guardar };
}
