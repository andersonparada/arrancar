<script setup lang="ts">
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import CamposDeContinuacion from './CamposDeContinuacion.vue';
import CamposDeLaRecepcion from './CamposDeLaRecepcion.vue';
import CamposDelOficio from './CamposDelOficio.vue';
import CamposDeLoQueOrdena from './CamposDeLoQueOrdena.vue';

/** Lo propio de un embargo en tres bloques: el oficio, cómo se recibió y qué ordena. */
defineProps<{ errores: Record<string, string>; esAlimentos: boolean }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <p v-if="edicion.id" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      Si la persona tiene otra orden o dinero retenido, algunos cambios no rigen hasta que otra persona los autorice.
    </p>
    <CamposDeContinuacion v-if="!edicion.id" v-model="edicion" />
    <CamposDelOficio v-model="edicion" :errores="errores" />
    <CamposDeLaRecepcion v-model="edicion" :errores="errores" :sin-fecha="!!edicion.oficioHasta && !edicion.id" />
    <CamposDeLoQueOrdena v-model="edicion" :errores="errores" :es-alimentos="esAlimentos" />
  </div>
</template>
