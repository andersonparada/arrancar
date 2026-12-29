<script setup lang="ts">
import { computed } from 'vue';
import type { EdicionDeCompensacion } from '../../composables/compensaciones/edicion-de-compensacion';
import type { Preguntas } from '../../composables/compensaciones/usar-confirmaciones-vigentes';

/** Lo que el servidor pide confirmar (retenciones y el monto de bancarización): cada casilla aparece cuando la pide. */
const props = defineProps<{ preguntas: Preguntas }>();
const edicion = defineModel<EdicionDeCompensacion>({ required: true });

const CASILLAS = [
  { campo: 'confirmoSinRetencionPorCobrar', texto: 'No me van a retener en esos documentos.' },
  { campo: 'confirmoSinRetencionPorPagar', texto: 'No voy a retener en esos documentos.' },
  { campo: 'confirmoElUmbral', texto: 'Leí el aviso y quiero compensar de todos modos.' },
] as const;

const visibles = computed(() => CASILLAS.filter(({ campo }) => props.preguntas[campo] || edicion.value[campo]));
</script>

<template>
  <div v-if="visibles.length" class="space-y-3 rounded-lg bg-trigo-300/30 p-4 dark:bg-trigo-500/20">
    <div v-for="{ campo, texto } in visibles" :key="campo">
      <p v-if="preguntas[campo]" role="alert" class="text-sm">{{ preguntas[campo] }}</p>
      <label class="mt-1 flex items-start gap-3 text-sm font-medium">
        <input
          v-model="edicion[campo]"
          type="checkbox"
          class="mt-0.5 size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
        />
        {{ texto }}
      </label>
    </div>
  </div>
</template>
