<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { diaCorto } from '../../composables/dia/textos-del-dia';
import type { ResultadoDelDiaGuardado } from '../../composables/dia/usar-envio-del-dia';

/** «Guardado», las sumas para revisarlas contra el cuaderno y el día que sigue. */
const props = defineProps<{ resultado: ResultadoDelDiaGuardado; siguiente: string | null }>();
defineEmits<{ seguir: [fecha: string]; abrir: [] }>();
const titulo = computed(
  () => `${props.resultado.correccion ? 'Cambios guardados del' : 'Guardado el'} ${diaCorto(props.resultado.fecha)}`,
);
</script>

<template>
  <section class="space-y-3 rounded-2xl bg-campo-50 p-4 dark:bg-campo-900/30" role="status">
    <h2 class="text-lg font-semibold">{{ titulo }}</h2>
    <ul v-if="resultado.sumas.length" class="space-y-1 text-sm">
      <li v-for="suma in resultado.sumas" :key="suma">{{ suma }}</li>
    </ul>
    <ul v-if="resultado.avisos.length" class="space-y-1 rounded-xl bg-trigo-300/30 p-3 text-sm">
      <li v-for="(aviso, indice) in resultado.avisos" :key="indice">{{ aviso.mensaje }}</li>
    </ul>
    <BotonBase v-if="siguiente" class="w-full" @click="$emit('seguir', siguiente)">
      Seguir con el {{ diaCorto(siguiente) }}
    </BotonBase>
    <BotonBase class="w-full" variante="fantasma" @click="$emit('abrir')">Abrir lo guardado</BotonBase>
  </section>
</template>
