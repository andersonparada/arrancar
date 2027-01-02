<script setup lang="ts">
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import OpcionesDeRadio from './OpcionesDeRadio.vue';

/** Antes de corregir un pago viejo: la salida anotada a mano se anula, o el dinero bajaría dos veces. */
defineProps<{ error?: string | undefined }>();
const respuesta = defineModel<'si' | 'no' | null>({ required: true });
const respuestas = [
  { valor: 'si' as const, texto: textos.salidaAManoSi },
  { valor: 'no' as const, texto: textos.salidaAManoNo },
];
</script>

<template>
  <div class="space-y-2">
    <OpcionesDeRadio
      v-model="respuesta"
      columnas
      :etiqueta="textos.salidaAMano"
      :opciones="respuestas"
      :error="error"
    />
    <p v-if="respuesta === 'no'" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      {{ textos.salidaAManoAnule }}
    </p>
  </div>
</template>
