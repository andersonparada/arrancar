<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  faltaPorElegir,
  preparadoDe,
  respuestasDe,
  type Preparado,
  type Respuestas,
} from '../composables/opciones-de-venta';
import type { PreguntaDeOpciones } from '../composables/usar-pregunta-de-opciones';
import PasoDeElegir from './PasoDeElegir.vue';

/** La hoja que sube al tocar algo que se hace al momento y deja elegir o quitar. */
const props = defineProps<{ pregunta: PreguntaDeOpciones | null }>();
const emit = defineEmits<{ confirmar: [preparado: Preparado]; cerrar: [] }>();

const respuestas = ref<Respuestas>({});
watch(
  () => props.pregunta,
  (pregunta) => (respuestas.value = pregunta ? respuestasDe(pregunta.pasos, pregunta.anterior) : {}),
  { immediate: true },
);
const falta = computed(() => faltaPorElegir(props.pregunta?.pasos ?? [], respuestas.value));

function confirmar(): void {
  if (props.pregunta && !falta.value) emit('confirmar', preparadoDe(props.pregunta.pasos, respuestas.value));
}
</script>

<template>
  <VentanaModal :abierta="!!pregunta" :titulo="pregunta?.titulo ?? ''" encima @cerrar="emit('cerrar')">
    <div class="space-y-4">
      <PasoDeElegir
        v-for="paso in pregunta?.pasos"
        :key="paso.clave"
        :paso="paso"
        :model-value="respuestas[paso.clave] ?? { veces: {}, sin: false }"
        @update:model-value="respuestas = { ...respuestas, [paso.clave]: $event }"
      />
    </div>
    <template #pie>
      <p v-if="falta" role="status" class="text-sm text-tierra-600 sm:mr-auto sm:self-center dark:text-tierra-300">
        {{ falta }}
      </p>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase class="py-3" :deshabilitado="!!falta" @click="confirmar">Agregar</BotonBase>
    </template>
  </VentanaModal>
</template>
