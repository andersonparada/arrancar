<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** Lo marcado como resuelto a mano que la apertura nueva puede repetir: se revisa y se escribe un motivo para armar. */
defineProps<{ resueltas: { casos: string[]; aviso: string | null } }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <div class="mt-4 space-y-3 rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/15" role="note">
    <p class="font-medium">Se marcaron como resueltas a mano:</p>
    <ul class="list-disc pl-5">
      <li v-for="(caso, i) in resueltas.casos" :key="`${caso}-${i}`">{{ caso }}</li>
    </ul>
    <p>{{ resueltas.aviso }}</p>
    <CampoTexto
      v-model="motivo"
      etiqueta="Motivo para volver a armar"
      multilinea
      contar
      :longitud-maxima="300"
      ayuda="Se pide al armar otra vez o al cambiar el inicio, y queda en la auditoría."
    />
  </div>
</template>
