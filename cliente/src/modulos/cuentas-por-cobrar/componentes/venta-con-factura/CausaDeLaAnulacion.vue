<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { CAUSAS_DE_ANULACION } from '../../composables/venta-con-factura/detalles-de-factura';
import type { CausaDeAnulacionDeFactura } from '../../servicios/tipos-de-venta-con-factura';

/** Por qué se anula una venta con factura; de eso depende si la factura se puede registrar de nuevo. */
defineProps<{ emitidaEl: string }>();
const causa = defineModel<CausaDeAnulacionDeFactura | null>('causa', { required: true });
const fecha = defineModel<string>('fecha', { required: true });
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">¿Por qué se anula la factura?</legend>
    <label
      v-for="opcion in CAUSAS_DE_ANULACION"
      :key="opcion.valor"
      class="flex cursor-pointer gap-2 rounded-lg p-3 text-sm ring-1 ring-tierra-200 has-checked:ring-2 has-checked:ring-campo-600 dark:ring-tierra-700"
    >
      <input v-model="causa" type="radio" name="causa-de-anulacion" :value="opcion.valor" required />
      <span>
        <strong class="block">{{ opcion.texto }}</strong>
        {{ opcion.ayuda }}
      </span>
    </label>
    <CampoTexto
      v-if="causa === 'fel_anulada_en_la_sat'"
      v-model="fecha"
      etiqueta="Fecha en que se anuló en la SAT"
      :ayuda="`Desde la emisión (${emitidaEl}) hasta hoy.`"
      tipo="date"
      requerido
    />
  </fieldset>
</template>
