<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { CAUSAS_DE_ANULACION } from '../../composables/venta-con-factura/detalles-de-factura';
import type { CausaDeAnulacionDeFactura } from '../../servicios/tipos-de-venta-con-factura';

/** Por qué se anula una factura o su nota; de eso depende si el documento se puede registrar de nuevo. */
defineProps<{ emitidaEl: string; documento?: 'factura' | 'nota' }>();
const causa = defineModel<CausaDeAnulacionDeFactura | null>('causa', { required: true });
const fecha = defineModel<string>('fecha', { required: true });
/** Los textos hablan de la factura; en una devolución, de su nota. */
const delDocumento = (texto: string, documento?: string) => texto.replace('La factura', `La ${documento ?? 'factura'}`);
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">¿Por qué se anula la {{ documento ?? 'factura' }}?</legend>
    <label
      v-for="opcion in CAUSAS_DE_ANULACION"
      :key="opcion.valor"
      class="flex cursor-pointer gap-2 rounded-lg p-3 text-sm ring-1 ring-tierra-200 has-checked:ring-2 has-checked:ring-campo-600 dark:ring-tierra-700"
    >
      <input v-model="causa" type="radio" name="causa-de-anulacion" :value="opcion.valor" required />
      <span>
        <strong class="block">{{ delDocumento(opcion.texto, documento) }}</strong>
        {{ delDocumento(opcion.ayuda, documento) }}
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
