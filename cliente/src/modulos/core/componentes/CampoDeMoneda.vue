<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { usarMonedas } from '../almacenes/monedas';
import { MONEDA_BASE } from '../utilidades/opciones-de-moneda';
import BotonBase from './BotonBase.vue';
import CampoSelector from './CampoSelector.vue';

/**
 * Selector de moneda: el quetzal y las monedas disponibles, por nombre. No aparece si Multimoneda está inactivo ni si
 * la pantalla no admite otra moneda (`admite` en falso). Si el registro ya está en otra moneda y el módulo se apagó,
 * se ve la moneda pero no se puede cambiar.
 */
const props = withDefaults(
  defineProps<{ etiqueta?: string; admite?: boolean; deshabilitado?: boolean; error?: string }>(),
  {
    etiqueta: 'Moneda',
    admite: true,
    error: undefined,
  },
);
const modelo = defineModel<string>({ default: MONEDA_BASE });
const monedas = usarMonedas();

onMounted(() => void monedas.cargar());

const conMonedaAjena = computed(() => modelo.value !== MONEDA_BASE && !monedas.multimonedaActivo);
const visible = computed(() => props.admite && (monedas.multimonedaActivo || conMonedaAjena.value));
const opciones = computed(() => monedas.opciones(modelo.value));
</script>

<template>
  <div v-if="visible" class="space-y-1">
    <CampoSelector
      v-model="modelo"
      :etiqueta="etiqueta"
      :opciones="opciones"
      :error="error"
      :deshabilitado="deshabilitado || conMonedaAjena"
      requerido
    />
    <div
      v-if="monedas.errorDeCarga"
      class="flex flex-wrap items-center gap-2 text-sm text-red-700 dark:text-red-400"
      role="alert"
    >
      <span>{{ monedas.errorDeCarga }} Solo se ofrece el quetzal hasta que cargue el catálogo.</span>
      <BotonBase variante="secundario" pequeno @click="monedas.cargar()">Reintentar</BotonBase>
    </div>
  </div>
</template>
