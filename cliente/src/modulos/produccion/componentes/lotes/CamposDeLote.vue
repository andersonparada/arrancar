<script setup lang="ts">
import { unidadEnPlural } from '@/modulos/core/utilidades/unidades';
import { computed, ref } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { esPositiva } from '../../composables/cantidades';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import type { DiferenciasPorExplicar } from '../../composables/lotes/que-paso';
import type { ParaAnotar, PropuestaDeLote } from '../../servicios/lotes.api';
import DatosDelLoteNuevo from './DatosDelLoteNuevo.vue';
import IngredientesDelLote from './IngredientesDelLote.vue';
import ProductoDanado from './ProductoDanado.vue';
import PreguntasQuePaso from './PreguntasQuePaso.vue';
import CamposDeVarios from './varios/CamposDeVarios.vue';

/** Todo lo que se llena al anotar un lote, de arriba abajo en el orden en que se piensa. */
const props = defineProps<{
  opciones: ParaAnotar;
  propuesta: PropuestaDeLote | null;
  preguntas: DiferenciasPorExplicar | null;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const emit = defineEmits<{ anoteMal: [renglonId: string | null] }>();
const algoSePerdio = ref(false);
const recetas = computed(() => props.opciones.recetas.map((r) => ({ valor: r.id as string | null, texto: r.nombre })));
/** Con la pregunta del rendimiento a la vista, lo dañado se escribe allí. */
const muestraDanado = computed(
  () =>
    !edicion.value.sePerdioTodo &&
    !props.preguntas?.rendimiento &&
    (algoSePerdio.value || esPositiva(edicion.value.danada)),
);
const preguntados = computed(() => props.preguntas?.ingredientes.map((i) => i.renglonId) ?? []);
const cambiar = (datos: Partial<EdicionDeLote>): void => void (edicion.value = { ...edicion.value, ...datos });
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.recetaId"
      etiqueta="¿Qué preparó?"
      :opciones="recetas"
      :error="errores.recetaId"
      texto-vacio="Elija la receta"
    />
    <CamposDeVarios
      v-if="propuesta?.rinde === 'varios'"
      v-model="edicion"
      :opciones="opciones"
      :propuesta="propuesta"
      :preguntas="preguntas"
      :errores="errores"
      @anote-mal="emit('anoteMal', $event)"
    />
    <template v-else-if="propuesta">
      <CampoTexto
        :model-value="edicion.preparada"
        :etiqueta="`¿Para cuántos preparó? (${unidadEnPlural(propuesta.unidadNombre)})`"
        modo-de-entrada="decimal"
        :error="errores.preparada"
        @update:model-value="cambiar({ preparada: $event ?? '', respuestaDelRendimiento: null })"
      />
      <CampoTexto
        v-if="!edicion.sePerdioTodo"
        :model-value="edicion.producida"
        :etiqueta="`¿Cuántos salieron buenos? (${unidadEnPlural(propuesta.unidadNombre)})`"
        modo-de-entrada="decimal"
        :error="errores.producida"
        @update:model-value="cambiar({ producida: $event ?? '', respuestaDelRendimiento: null })"
      />
      <PreguntasQuePaso
        v-if="preguntas && !edicion.sePerdioTodo"
        v-model="edicion"
        :por="preguntas"
        :unidad="propuesta.unidadNombre"
        :errores="errores"
        :algo-se-perdio="algoSePerdio"
        @anote-mal="emit('anoteMal', $event)"
      />
      <ProductoDanado v-if="muestraDanado" v-model="edicion" :unidad="propuesta.unidadNombre" :errores="errores" />
      <IngredientesDelLote
        v-model="edicion"
        v-model:con-perdida="algoSePerdio"
        :errores="errores"
        :preguntados="preguntados"
      />
      <DatosDelLoteNuevo v-model="edicion" :opciones="opciones" :propuesta="propuesta" :errores="errores" />
      <details v-if="propuesta.preparacion" class="text-sm">
        <summary class="cursor-pointer font-medium">Cómo se prepara</summary>
        <p class="pt-2 whitespace-pre-line">{{ propuesta.preparacion }}</p>
      </details>
    </template>
  </div>
</template>
