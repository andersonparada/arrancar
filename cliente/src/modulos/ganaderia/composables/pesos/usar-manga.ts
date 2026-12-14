import { computed, type Ref } from 'vue';
import type { ActividadDeJornada, Jornada } from '../../servicios/jornadas.api';
import { esActividadDeManga } from '../reproduccion/actividades-de-manga';
import { textosDeLaManga } from '../reproduccion/captura-de-actividad';
import { pendientesSegunActividad } from '../reproduccion/pendientes-de-la-manga';
import { usarCapturaDeActividad } from '../reproduccion/usar-captura-de-actividad';
import type { HechoDeLaManga } from '../reproduccion/usar-hechos-de-la-manga';
import { resumenDeLaManga, type AnimalParaPesar, type PesadaCapturada } from './captura-de-manga';
import { usarCapturaDeManga } from './usar-captura-de-manga';
import { usarCierreDeManga, usarEstadoDeLaManga, usarRetomaDeManga } from './usar-estado-de-la-manga';
import { usarPreparacionDeManga } from './usar-preparacion-de-manga';

export type { FaseDeLaManga } from './usar-estado-de-la-manga';

/** Lo ya registrado en la manga actual (pesadas o los registros de la actividad), para contar y saber quién falta. */
function usarHechasDeLaManga(
  captura: { pesadas: Ref<PesadaCapturada[]> },
  serie: { hechos: Ref<HechoDeLaManga[]> },
  actividad: Ref<ActividadDeJornada>,
) {
  return computed<{ animalId: string }[]>(() =>
    actividad.value === 'pesaje' ? captura.pesadas.value : serie.hechos.value,
  );
}

/** Los animales del lote a los que les toca la actividad y no tienen registro en la manga; `null` si la manga no es de un lote. */
function usarPendientesDeLaManga(
  animalesDelLote: Ref<AnimalParaPesar[] | null>,
  hechas: Ref<{ animalId: string }[]>,
  actividad: Ref<ActividadDeJornada>,
) {
  return computed(() =>
    animalesDelLote.value ? pendientesSegunActividad(animalesDelLote.value, actividad.value, hechas.value) : null,
  );
}

/** El resumen de la manga actual: cuántos registros, el promedio (solo al pesar) y, con lote, los que faltan. */
function usarResumenDeManga(
  captura: { pesadas: Ref<PesadaCapturada[]>; mostrar: (kilos: number) => string },
  serie: { hechos: Ref<HechoDeLaManga[]> },
  contexto: { jornada: Ref<Jornada | null>; animalesDelLote: Ref<AnimalParaPesar[] | null> },
) {
  const actividad = computed(() => contexto.jornada.value?.actividad ?? 'pesaje');
  const hechas = usarHechasDeLaManga(captura, serie, actividad);
  const pesaje = computed(() => resumenDeLaManga(captura.pesadas.value));
  const pendientes = usarPendientesDeLaManga(contexto.animalesDelLote, hechas, actividad);
  const entrada = () => ({
    actividad: actividad.value,
    cantidad: hechas.value.length,
    pesaje: pesaje.value,
    faltan: pendientes.value?.length ?? null,
  });
  const textos = computed(() => textosDeLaManga(entrada(), captura.mostrar));
  return {
    resumen: pesaje,
    pendientes,
    textoDelResumen: computed(() => textos.value.cierre),
    textoFinal: computed(() => textos.value.final),
  };
}

/** Las dos capturas (pesar, y las demás actividades), la retoma tras recargar y el resumen de la manga. */
function usarCapturasDeLaManga(estado: ReturnType<typeof usarEstadoDeLaManga>) {
  const captura = usarCapturaDeManga(estado.jornada, estado.animalesDelLote);
  const serie = usarCapturaDeActividad(estado.jornada, estado.animalesDelLote);
  const recuperar = (id: string): Promise<void> =>
    estado.jornada.value?.actividad === 'pesaje' ? captura.recuperar(id) : serie.recuperar(id);
  usarRetomaDeManga(estado.iniciar, recuperar, esActividadDeManga);
  const resumen = usarResumenDeManga({ pesadas: captura.pesadas, mostrar: captura.unidad.mostrar }, serie, estado);
  return { captura, serie, resumen };
}

/** La pantalla Manga: preparar la jornada de la actividad, capturar animal por animal, terminar y ver el resumen. */
export function usarManga() {
  const estado = usarEstadoDeLaManga();
  const { captura, serie, resumen } = usarCapturasDeLaManga(estado);

  return {
    fase: estado.fase,
    jornada: estado.jornada,
    captura,
    serie,
    preparacion: usarPreparacionDeManga(estado.iniciar),
    ...resumen,
    nueva: async () => {
      captura.pesadas.value = [];
      serie.limpiarHechos();
      await estado.reiniciar();
    },
    ...usarCierreDeManga(
      () => estado.jornada.value,
      () => `${resumen.textoDelResumen.value} Ya no se podrán agregar más registros a esta manga.`,
      () => (estado.fase.value = 'terminada'),
    ),
  };
}
