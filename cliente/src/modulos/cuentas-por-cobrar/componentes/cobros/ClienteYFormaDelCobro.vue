<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { usarClientesDelCobro } from '../../composables/cobros/usar-datos-del-cobro';
import type { OpcionDeForma } from '../../composables/cobros/formas-del-cobro';
import type { FormaDeCobro } from '../../servicios/tipos-de-cobros';
import PestanasDeFormaDeCobro from './PestanasDeFormaDeCobro.vue';

/** Quién pagó y cómo se anota el dinero. */
defineProps<{
  clientes: ReturnType<typeof usarClientesDelCobro>;
  formas: OpcionDeForma[];
  /** Dónde va lo que esta forma no recibe. */
  ayuda: string | null;
  error?: string | undefined;
}>();
const clienteId = defineModel<string | null>('clienteId', { required: true });
const forma = defineModel<FormaDeCobro>('forma', { required: true });
</script>

<template>
  <TarjetaBase class="space-y-4">
    <CampoSelector
      v-model="clienteId"
      etiqueta="Cliente que pagó"
      :opciones="clientes.opciones.value"
      :error="error"
      requerido
    />
    <p
      v-if="!clientes.cargando.value && clientes.clientes.value.length === 0"
      class="text-sm text-tierra-600 dark:text-tierra-300"
    >
      Todavía no hay clientes activos. Registre uno en Clientes para poder cobrarle.
    </p>
    <PestanasDeFormaDeCobro v-model="forma" :formas="formas" />
    <p v-if="ayuda" class="text-sm">{{ ayuda }}</p>
  </TarjetaBase>
</template>
