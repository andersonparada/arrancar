<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { avisoDeFirmeza, tituloDeResolucion } from '../../composables/embargos/edicion-de-resolucion';
import type { ResolucionDeLaOrden } from '../../servicios/embargos.tipos';

/** La resolución que ordena terminar. Se ofrecen las que el servidor dice que sirven. */
const props = defineProps<{
  resoluciones: ResolucionDeLaOrden[];
  /** El servidor respondió que sin ella no se puede terminar. */
  requerida: boolean;
  puedeRegistrar: boolean;
}>();
const emit = defineEmits<{ registrar: [] }>();
const elegida = defineModel<string | null>({ required: true });

const opciones = computed(() => [
  { valor: null, texto: 'Sin resolución registrada' },
  ...props.resoluciones
    .filter(({ sirveParaTerminar, rigeDesdeLaFecha }) => sirveParaTerminar || rigeDesdeLaFecha)
    .map((r) => ({
      valor: r.id,
      texto: r.rigeDesdeLaFecha
        ? `${tituloDeResolucion(r)} (rige desde el ${formatearFecha(r.rigeDesdeLaFecha)})`
        : tituloDeResolucion(r),
      deshabilitada: !r.sirveParaTerminar,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
]);
const aviso = computed(() =>
  avisoDeFirmeza('terminar', props.resoluciones.find(({ id }) => id === elegida.value) ?? null),
);
</script>

<template>
  <div class="space-y-2">
    <CampoSelector
      v-model="elegida"
      etiqueta="Resolución que lo respalda"
      :requerido="requerida"
      :opciones="opciones"
      :error="requerida && !elegida ? 'Elija la resolución, o regístrela primero.' : undefined"
      ayuda="Elija lo que comunicó el juzgado. Es obligatoria si la persona tiene otra orden o dinero retenido; en ese caso, además, lo autoriza otra persona."
    />
    <p v-if="aviso" role="alert" class="text-sm text-amber-800 dark:text-amber-200">{{ aviso }}</p>
    <BotonBase v-if="puedeRegistrar" variante="secundario" pequeno @click="emit('registrar')">
      Registrar resolución
    </BotonBase>
  </div>
</template>
