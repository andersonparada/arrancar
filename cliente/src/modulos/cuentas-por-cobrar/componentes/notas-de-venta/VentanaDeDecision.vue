<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  motivoIncompleto,
  opcionesDeDecision,
  tituloDeLaRechazada,
} from '../../composables/notas-de-venta/nota-rechazada';
import type { DecisionDeNota, DecisionEscrita, NotaRechazada } from '../../servicios/notas-rechazadas.api';

/** Qué se hace con la nota rechazada: ninguna salida viene marcada y todas piden motivo. */
const props = defineProps<{ nota: NotaRechazada | null; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ decidir: [escrita: DecisionEscrita]; cerrar: [] }>();
const decision = ref<DecisionDeNota | null>(null);
const motivo = ref('');
const falta = ref('');
const opciones = computed(() => (props.nota ? opcionesDeDecision(props.nota) : []));

watch(
  () => props.nota?.id,
  () => {
    decision.value = null;
    motivo.value = falta.value = '';
  },
);

function decidir(): void {
  falta.value = motivoIncompleto(motivo.value);
  if (decision.value && !falta.value) emit('decidir', { decision: decision.value, motivo: motivo.value.trim() });
}
</script>

<template>
  <VentanaModal :abierta="nota !== null" titulo="Decidir sobre la nota rechazada" @cerrar="emit('cerrar')">
    <form id="formulario-de-decision" class="space-y-4" novalidate @submit.prevent="decidir">
      <p v-if="nota" class="text-sm font-medium break-words">{{ tituloDeLaRechazada(nota) }}</p>
      <fieldset class="space-y-2">
        <legend class="mb-2 text-sm">Elija qué pasa</legend>
        <label
          v-for="opcion in opciones"
          :key="opcion.valor"
          class="flex cursor-pointer gap-2 rounded-lg p-3 text-sm ring-1 ring-tierra-200 has-checked:ring-2 has-checked:ring-campo-600 dark:ring-tierra-700"
        >
          <input v-model="decision" type="radio" name="decision-de-la-nota" :value="opcion.valor" />
          <span>
            <strong class="block">{{ opcion.texto }}</strong>
            {{ opcion.ayuda }}
          </span>
        </label>
      </fieldset>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        :error="falta || errores.motivo"
        :longitud-maxima="200"
        contar
        multilinea
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-decision" :disabled="!decision" :cargando="enviando">
        Anotar la decisión
      </BotonBase>
    </template>
  </VentanaModal>
</template>
