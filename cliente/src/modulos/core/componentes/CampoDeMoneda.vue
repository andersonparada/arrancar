<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { usarMonedas } from '../almacenes/monedas';
import { MONEDA_BASE } from '../utilidades/opciones-de-moneda';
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

onMounted(() => void monedas.cargar().catch(() => undefined));

const conMonedaAjena = computed(() => modelo.value !== MONEDA_BASE && !monedas.multimonedaActivo);
const visible = computed(() => props.admite && (monedas.multimonedaActivo || conMonedaAjena.value));
const opciones = computed(() => monedas.opciones(modelo.value));
</script>

<template>
  <CampoSelector
    v-if="visible"
    v-model="modelo"
    :etiqueta="etiqueta"
    :opciones="opciones"
    :error="error"
    :deshabilitado="deshabilitado || conMonedaAjena"
    requerido
  />
</template>
