<script setup lang="ts">
import SeccionesEnLaFicha from '@/modulos/core/componentes/SeccionesEnLaFicha.vue';
import type { Planilla } from '../../servicios/planillas.tipos';

/** Lo que otros módulos ofrecen al aprobar el aguinaldo o el Bono 14. */
defineProps<{ planilla: Pick<Planilla, 'id' | 'estado' | 'tipo'> }>();
</script>

<template>
  <SeccionesEnLaFicha
    v-if="planilla.estado === 'aprobada' && ['aguinaldo', 'bono_14'].includes(planilla.tipo)"
    en="prestacion-aprobada"
    :registro-id="planilla.id"
  />
</template>
