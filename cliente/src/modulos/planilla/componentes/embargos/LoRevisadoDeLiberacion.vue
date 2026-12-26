<script setup lang="ts">
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { AVISO_TRAS_EL_CESE, detallesDeLoRevisado, textosDeOtrasOrdenes } from '../../composables/embargos/lo-revisado';
import type { LoRevisado } from '../../servicios/embargos.tipos';

/** A quién iría el dinero si se autoriza, tal como está hoy. */
withDefaults(defineProps<{ revisado: LoRevisado; titulo?: string }>(), { titulo: 'A quién iría el dinero' });
</script>

<template>
  <section class="space-y-2">
    <h3 class="font-semibold">{{ titulo }}</h3>
    <p v-if="revisado.trasElCese" role="alert" class="text-amber-800 dark:text-amber-200">{{ AVISO_TRAS_EL_CESE }}</p>
    <DatosDelRegistro :detalles="detallesDeLoRevisado(revisado)" />
    <p v-for="(texto, indice) in textosDeOtrasOrdenes(revisado)" :key="indice">{{ texto }}</p>
  </section>
</template>
