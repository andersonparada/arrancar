<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { esPositiva } from '../../composables/cantidades';
import { conFilaCambiada } from '../../composables/lotes/cambios-de-varios';
import { cuadraElRendimiento, type EdicionDeLote, type FilaDeLote } from '../../composables/lotes/edicion-de-lote';
import {
  contestarIngrediente,
  ayudasDeRendimiento,
  contestarRendimiento,
  hayPreguntaNueva,
  sacoMas,
  salieronDeMas,
  salieronMenos,
  tituloDeIngrediente,
  tituloDeRendimiento,
  type Contestacion,
  type DiferenciasPorExplicar,
} from '../../composables/lotes/que-paso';
import PerdidaDeIngrediente from './PerdidaDeIngrediente.vue';
import PreguntaQuePaso from './PreguntaQuePaso.vue';
import ProductoDanado from './ProductoDanado.vue';

/** Lo que no coincide con la receta, para que quien anota diga qué pasó, una diferencia a la vez. */
const props = defineProps<{
  por: DiferenciasPorExplicar;
  unidad: string;
  errores: Record<string, string>;
  /** Tocó «Algo se echó a perder». */
  algoSePerdio?: boolean;
  /** Con varios productos: el título de la pregunta por lo aprovechado. */
  deVarios?: string | undefined;
  materiaId?: string | undefined;
}>();
const edicion = defineModel<EdicionDeLote>({ required: true });
/** «Anoté mal»: el renglón, o `null` si es la del rendimiento. */
const emit = defineEmits<{ anoteMal: [renglonId: string | null] }>();
const panel = ref<HTMLElement | null>(null);

const filas = computed(() =>
  props.por.ingredientes.flatMap(({ renglonId }) => edicion.value.filas.filter((f) => f.renglonId === renglonId)),
);

function contestar(renglonId: string, contestacion: Contestacion): void {
  edicion.value = {
    ...edicion.value,
    filas: edicion.value.filas.map((f) => (f.renglonId === renglonId ? contestarIngrediente(f, contestacion) : f)),
  };
  if (contestacion === 'anote_mal') emit('anoteMal', renglonId);
}

function contestarSalida(contestacion: Contestacion): void {
  edicion.value = contestarRendimiento(edicion.value, contestacion);
  if (contestacion === 'anote_mal') emit('anoteMal', null);
}

const poner = (nueva: FilaDeLote): void =>
  void (edicion.value = conFilaCambiada(edicion.value, nueva, props.materiaId));

const acercar = (): void => {
  panel.value?.focus({ preventScroll: true });
  panel.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
};
onMounted(acercar);
watch(
  () => props.por,
  (nuevas, antes) => {
    if (hayPreguntaNueva(nuevas, antes)) acercar();
  },
);
</script>

<template>
  <section
    ref="panel"
    tabindex="-1"
    aria-labelledby="que-paso"
    class="space-y-4 rounded-2xl bg-trigo-300/25 p-4 ring-1 ring-trigo-500 outline-none dark:bg-trigo-500/10"
  >
    <h2 id="que-paso" class="font-semibold">¿Qué pasó?</h2>
    <PreguntaQuePaso
      v-for="fila in filas"
      :key="fila.renglonId"
      :titulo="tituloDeIngrediente(fila)"
      :elegida="fila.respuesta"
      :puede-haber-perdida="sacoMas(fila) || esPositiva(fila.perdida)"
      :perdida-anotada="esPositiva(fila.perdida)"
      @contestar="contestar(fila.renglonId, $event)"
    >
      <PerdidaDeIngrediente :model-value="fila" @update:model-value="poner($event!)" />
    </PreguntaQuePaso>
    <PreguntaQuePaso
      v-if="por.rendimiento && deVarios"
      :titulo="deVarios"
      :elegida="edicion.respuestaDelRendimiento"
      puede-haber-perdida
      :pidio-anotar="algoSePerdio"
      ayuda-normal="Así quedó este lote."
      @contestar="contestarSalida"
    >
      <p class="text-sm">
        Toque el nombre del producto y anote la parte que se dañó, o anote lo que se derramó de la materia prima.
      </p>
    </PreguntaQuePaso>
    <PreguntaQuePaso
      v-else-if="por.rendimiento"
      v-bind="ayudasDeRendimiento(edicion, unidad)"
      :titulo="tituloDeRendimiento(edicion, unidad)"
      :elegida="edicion.respuestaDelRendimiento"
      :puede-haber-perdida="salieronMenos(edicion)"
      :perdida-anotada="esPositiva(edicion.danada)"
      :pidio-anotar="algoSePerdio"
      :no-explica="salieronDeMas(edicion)"
      :cuadra="cuadraElRendimiento(edicion)"
      @contestar="contestarSalida"
    >
      <ProductoDanado v-model="edicion" :unidad="unidad" :errores="errores" />
    </PreguntaQuePaso>
  </section>
</template>
