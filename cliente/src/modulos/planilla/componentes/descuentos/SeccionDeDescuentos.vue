<script setup lang="ts">
import { usarDescuentos } from '../../composables/descuentos/usar-descuentos';
import PanelDeDescuentos from './PanelDeDescuentos.vue';

/**
 * Los descuentos de una persona en su ficha: embargos, anticipos, deudas con el patrono y voluntarios, con el saldo de cada
 * uno. Solo se ve con `planilla.descuentos.ver`.
 */
const props = defineProps<{ trabajadorId: string; nombre: string }>();
const pantalla = usarDescuentos({ id: props.trabajadorId, nombre: props.nombre });
</script>

<template>
  <div class="space-y-3">
    <h2 class="text-base font-semibold">Descuentos</h2>
    <PanelDeDescuentos :pantalla="pantalla" :nombre-fijo="nombre" />
  </div>
</template>
