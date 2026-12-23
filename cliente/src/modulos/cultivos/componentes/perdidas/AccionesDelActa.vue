<script setup lang="ts">
import { ExternalLink, FileUp } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { numeroDePerdida } from '../../composables/perdidas/detalles-de-perdida';
import { puedeSubirActa } from '../../composables/perdidas/edicion-de-acta';
import { direccionDelActa } from '../../composables/perdidas/usar-acta-de-perdida';
import type { Perdida } from '../../servicios/perdidas.api';

/** El acta de una pérdida: abrirla, y adjuntarla o reemplazarla mientras la pérdida siga vigente. */
const props = defineProps<{ perdida: Perdida }>();
const emit = defineEmits<{ adjuntar: [] }>();
const sesion = usarSesion();
const puedeSubir = computed(() =>
  puedeSubirActa(props.perdida, {
    crear: sesion.puede('cultivos.perdidas.crear'),
    anular: sesion.puede('cultivos.perdidas.anular'),
  }),
);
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
  <BotonBase v-if="puedeSubir" variante="fantasma" pequeno :icono="FileUp" @click="emit('adjuntar')">
    {{ perdida.tieneActa ? 'Reemplazar documento' : 'Adjuntar acta o foto' }}
    <span class="sr-only">de la pérdida {{ numeroDePerdida(perdida) }}</span>
  </BotonBase>
</template>
