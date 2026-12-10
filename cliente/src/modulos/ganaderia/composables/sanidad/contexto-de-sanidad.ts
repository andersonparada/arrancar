import type { Ref } from 'vue';
import type { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Jornada } from '../../servicios/jornadas.api';
import type { EdicionDeAplicacion } from './edicion-de-aplicacion';
import type { usarAplicacionesDeLaManga } from './usar-aplicaciones-de-la-manga';

/** Lo que comparten «aplicar a un animal» y «aplicar a todo el lote» en la Manga de sanidad. */
export interface ContextoDeSanidad {
  jornada: Ref<Jornada | null>;
  edicion: Ref<EdicionDeAplicacion>;
  lista: ReturnType<typeof usarAplicacionesDeLaManga>;
  formulario: ReturnType<typeof usarFormulario>;
  /** La clave de captura del animal mientras no cambie lo que se aplica. */
  claveDe: (animalId: string) => string;
}
