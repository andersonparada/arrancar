<script setup lang="ts">
import { Play, Trash2 } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { DibujoPendiente } from '../../composables/dibujos/dibujo-pendiente';

/** Lo que hay que saber antes de seguir: un pendiente de otra parcela, o una caminata en pausa. */
defineProps<{ ajeno: DibujoPendiente | null; enPausa: boolean }>();
const emit = defineEmits<{ seguir: []; descartar: [] }>();
</script>

<template>
  <div v-if="ajeno" class="space-y-2 rounded-lg bg-amber-50 p-3 text-sm dark:bg-tierra-800" role="alert">
    <p>Hay un dibujo sin enviar de la parcela {{ ajeno.parcelaCodigo }}. Si camina otra, se pierde.</p>
    <RouterLink
      :to="{ name: 'parcelas.parcelas.caminar', params: { parcelaId: ajeno.parcelaId } }"
      class="font-medium text-campo-800 underline dark:text-campo-300"
    >
      Ir a enviarlo
    </RouterLink>
  </div>
  <div v-if="enPausa" class="flex flex-col gap-2 sm:flex-row">
    <BotonBase :icono="Play" class="w-full sm:w-auto" @click="emit('seguir')">Seguir caminando</BotonBase>
    <BotonBase variante="fantasma" :icono="Trash2" @click="emit('descartar')">Descartar</BotonBase>
  </div>
</template>
