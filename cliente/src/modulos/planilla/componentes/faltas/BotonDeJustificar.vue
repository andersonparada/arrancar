<script setup lang="ts">
import { FileCheck2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { fechaConDias } from '../../composables/faltas/justificacion-de-falta';
import type { Novedad } from '../../servicios/novedades.api';

/** El botón «Justificar» de una falta, igual donde sea que se vea. */
defineProps<{ falta: Novedad; nombre: string }>();
defineEmits<{ justificar: [] }>();
</script>

<template>
  <BotonBase
    v-permiso="'planilla.novedades.crear'"
    variante="secundario"
    pequeno
    :icono="FileCheck2"
    :aria-label="`Justificar la falta de ${nombre} del ${fechaConDias(falta)}`"
    @click="$emit('justificar')"
  >
    Justificar
  </BotonBase>
</template>
