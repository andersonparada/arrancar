<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_ESTADO, type FiltroDeSalidas } from '../../composables/salidas/filtros-de-salidas';

/** Los filtros comunes de Compras, Ventas y Bajas: finca, estado y fechas; los propios de cada lista van en el slot. */
defineProps<{ fincas: OpcionDeRegistro[]; rangoAlReves: boolean }>();
const filtro = defineModel<FiltroDeSalidas>({ required: true });
</script>

<template>
  <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <CampoSelector v-model="filtro.localidadId" etiqueta="Finca" :opciones="fincas" />
    <CampoSelector v-model="filtro.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO" />
    <CampoTexto v-model="filtro.desde" etiqueta="Desde" tipo="date" />
    <CampoTexto
      v-model="filtro.hasta"
      etiqueta="Hasta"
      tipo="date"
      :error="rangoAlReves ? 'La fecha final es anterior a la inicial.' : undefined"
    />
    <slot />
  </div>
</template>
