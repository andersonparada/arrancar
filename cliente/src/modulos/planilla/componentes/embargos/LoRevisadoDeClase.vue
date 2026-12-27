<script setup lang="ts">
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { textoDelCambioDeClase } from '../../composables/embargos/correccion-de-clase';
import { detallesDeLaClaseRevisada } from '../../composables/embargos/lo-revisado';
import type { ClaseRevisada } from '../../servicios/embargos-de-clase.tipos';
import DetalleDelFaltante from './DetalleDelFaltante.vue';

/** Lo que ve quien va a autorizar un cambio de clase: el dinero, a quién va, lo que faltó y los cambios de antes. */
defineProps<{ revisado: ClaseRevisada }>();
</script>

<template>
  <section class="space-y-2">
    <DatosDelRegistro :detalles="detallesDeLaClaseRevisada(revisado)" />
    <DetalleDelFaltante v-if="revisado.faltante" :faltante="revisado.faltante" />
    <p v-for="cambio in revisado.cambiosAnteriores" :key="cambio.autorizadoEl">{{ textoDelCambioDeClase(cambio) }}</p>
  </section>
</template>
