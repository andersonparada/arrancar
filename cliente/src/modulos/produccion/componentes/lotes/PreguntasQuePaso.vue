<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { propuestaDe, type EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import {
  contestarIngrediente,
  contestarRendimiento,
  sacoMas,
  salieronMenos,
  textoDeLaTanda,
  type Contestacion,
  type DiferenciasPorExplicar,
} from '../../composables/lotes/que-paso';
import PreguntaQuePaso from './PreguntaQuePaso.vue';

/** Lo que no coincide con la receta, para que quien anota diga qué pasó, una diferencia a la vez. */
const props = defineProps<{ por: DiferenciasPorExplicar; unidad: string }>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const panel = ref<HTMLElement | null>(null);

const filas = computed(() =>
  props.por.ingredientes.flatMap(({ renglonId }) => edicion.value.filas.filter((f) => f.renglonId === renglonId)),
);

function contestar(renglonId: string, contestacion: Contestacion): void {
  edicion.value = {
    ...edicion.value,
    filas: edicion.value.filas.map((f) => (f.renglonId === renglonId ? contestarIngrediente(f, contestacion) : f)),
  };
}

const acercar = (): void => {
  panel.value?.focus({ preventScroll: true });
  panel.value?.scrollIntoView({ block: 'center', behavior: 'smooth' });
};
onMounted(acercar);
watch(() => props.por, acercar);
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
      :titulo="`${fila.nombre}: sacó ${fila.cantidad || '0'} y lo normal son ${propuestaDe(fila)}`"
      :elegida="fila.respuesta"
      :puede-haber-perdida="sacoMas(fila)"
      @contestar="contestar(fila.renglonId, $event)"
    />
    <PreguntaQuePaso
      v-if="por.rendimiento"
      :titulo="`Preparó para ${textoDeLaTanda(edicion.preparada, unidad)} y salieron ${textoDeLaTanda(edicion.producida, unidad)}`"
      :elegida="edicion.respuestaDelRendimiento"
      :puede-haber-perdida="salieronMenos(edicion)"
      @contestar="edicion = contestarRendimiento(edicion, $event)"
    />
    <p class="text-xs">Si algo se echó a perder, escriba abajo cuánto y por qué.</p>
  </section>
</template>
