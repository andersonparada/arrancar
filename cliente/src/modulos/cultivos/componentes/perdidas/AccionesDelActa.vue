<script setup lang="ts">
import { ExternalLink, FileUp } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { numeroDePerdida } from '../../composables/perdidas/detalles-de-perdida';
import { direccionDelActa } from '../../composables/perdidas/usar-acta-de-perdida';
import type { Perdida } from '../../servicios/perdidas.api';

/** El acta de una pérdida: abrirla, y adjuntarla o reemplazarla mientras la pérdida siga vigente. */
defineProps<{ perdida: Perdida }>();
const emit = defineEmits<{ adjuntar: [] }>();
</script>

<template>
  <a
    v-if="perdida.tieneActa"
    v-permiso="'cultivos.perdidas.ver'"
    :href="direccionDelActa(perdida.id)"
    target="_blank"
    rel="noopener"
    class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-campo-700 hover:bg-tierra-100 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-400 dark:hover:bg-tierra-800"
  >
    <ExternalLink class="size-4" aria-hidden="true" />
    Ver documento
    <span class="sr-only">de la pérdida {{ numeroDePerdida(perdida) }} (se abre en otra pestaña)</span>
  </a>
  <span v-if="perdida.estado === 'vigente'" v-permiso="'cultivos.perdidas.anular'" class="contents">
    <BotonBase variante="fantasma" pequeno :icono="FileUp" @click="emit('adjuntar')">
      {{ perdida.tieneActa ? 'Reemplazar documento' : 'Adjuntar acta o foto' }}
      <span class="sr-only">de la pérdida {{ numeroDePerdida(perdida) }}</span>
    </BotonBase>
  </span>
</template>
