<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '../BotonBase.vue';

/** Va en el formulario de la factura cuando el cliente tiene ventas sin factura: pueden ser las de esta. */
const props = defineProps<{ cuantas: number; falta: string | null; cargando?: boolean; error?: string | null }>();
const emit = defineEmits<{ elegir: [] }>();
const texto = computed(() =>
  props.cuantas === 1
    ? 'Este cliente tiene 1 venta sin factura. ¿Es la de esta factura?'
    : `Este cliente tiene ${props.cuantas} ventas sin factura. ¿La factura es de alguna?`,
);
</script>

<template>
  <div
    v-if="cuantas"
    role="note"
    class="space-y-2 rounded-xl border border-trigo-400 bg-trigo-300/20 p-4 text-sm text-tierra-800 dark:border-trigo-500/50 dark:bg-tierra-800 dark:text-tierra-100"
  >
    <p class="font-medium">{{ texto }}</p>
    <p v-if="falta">{{ falta }}</p>
    <p v-if="error" role="alert" class="text-red-700 dark:text-red-300">{{ error }}</p>
    <BotonBase variante="secundario" pequeno :deshabilitado="!!falta" :cargando="cargando" @click="emit('elegir')">
      Elegir las ventas
    </BotonBase>
  </div>
</template>
