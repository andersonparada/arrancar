<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { conProductos } from '../../../composables/lotes/cambios-de-varios';
import type { EdicionDeLote } from '../../../composables/lotes/edicion-de-lote';
import { materiaDe, nombresDeAprovechamiento } from '../../../composables/lotes/lote-de-varios';
import type { DiferenciasPorExplicar } from '../../../composables/lotes/que-paso';
import { tituloDeAprovechamiento } from '../../../composables/lotes/textos-de-varios';
import type { ParaAnotar, PropuestaDeLote } from '../../../servicios/lotes.api';
import DatosDelLoteNuevo from '../DatosDelLoteNuevo.vue';
import IngredientesDelLote from '../IngredientesDelLote.vue';
import PreguntasQuePaso from '../PreguntasQuePaso.vue';
import MateriaDelLote from './MateriaDelLote.vue';
import ProductosDelLote from './ProductosDelLote.vue';

/** Un lote que da varios productos: lo que entró, lo que salió y, al final, lo demás que se usó. */
const props = defineProps<{
  opciones: ParaAnotar;
  propuesta: PropuestaDeLote;
  preguntas: DiferenciasPorExplicar | null;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const emit = defineEmits<{ anoteMal: [renglonId: string | null] }>();
const algoSePerdio = ref(false);
const materia = computed(() => materiaDe(edicion.value, props.propuesta));
const preguntados = computed(() => props.preguntas?.ingredientes.map((i) => i.renglonId) ?? []);
const hayOtros = computed(() => edicion.value.filas.length > 1);
const tituloDelRendimiento = computed(() => {
  const aprovechamiento = props.preguntas?.aprovechamiento;
  if (!aprovechamiento) return 'No coincide con lo normal';
  return tituloDeAprovechamiento(aprovechamiento, nombresDeAprovechamiento(edicion.value, materia.value));
});
/** Cuántas veces se tocó «Anoté mal»: lleva a los pesos hasta que se corrija algo. */
const revisar = ref(0);
watch([() => edicion.value.productos, () => edicion.value.preparada], () => (revisar.value = 0));
function anoteMal(renglonId: string | null): void {
  if (renglonId === null) revisar.value++;
  emit('anoteMal', renglonId);
}
</script>

<template>
  <div class="space-y-4">
    <MateriaDelLote
      v-if="materia && !edicion.sePerdioTodo"
      v-model="edicion"
      :propuesta="propuesta"
      :error="errores.preparada"
      :con-perdida="algoSePerdio"
      :preguntada="preguntados.includes(materia.renglonId)"
    />
    <ProductosDelLote
      v-if="!edicion.sePerdioTodo"
      :model-value="edicion.productos"
      :otros="propuesta.otrosArticulos ?? []"
      :errores="errores"
      :revisar="revisar"
      @update:model-value="edicion = conProductos(edicion, $event!)"
    />
    <PreguntasQuePaso
      v-if="preguntas && !edicion.sePerdioTodo"
      v-model="edicion"
      :por="preguntas"
      :unidad="propuesta.unidadNombre"
      :errores="errores"
      :algo-se-perdio="algoSePerdio"
      :de-varios="tituloDelRendimiento"
      :materia-id="materia?.renglonId"
      @anote-mal="anoteMal"
    />
    <IngredientesDelLote
      v-model="edicion"
      v-model:con-perdida="algoSePerdio"
      :errores="errores"
      :preguntados="preguntados"
      :omitir="materia?.renglonId"
      :sin-lista="!hayOtros"
    />
    <DatosDelLoteNuevo v-model="edicion" :opciones="opciones" :propuesta="propuesta" :errores="errores" />
    <details v-if="propuesta.preparacion" class="text-sm">
      <summary class="cursor-pointer font-medium">Cómo se prepara</summary>
      <p class="pt-2 whitespace-pre-line">{{ propuesta.preparacion }}</p>
    </details>
  </div>
</template>
