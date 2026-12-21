<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { atajosDePeriodo } from '../../composables/reportes/edicion-de-reportes';
import type { PeriodoDeReporte } from '../../servicios/reportes-de-planilla.api';

/**
 * El período del reporte: dos fechas y los períodos que más se piden como botones (un toque arma el reporte).
 * Enter o «Ver reporte» lo arma con las fechas escritas; el error dice cómo corregirlas.
 */
defineProps<{ error: string | null; cargando: boolean }>();
const emit = defineEmits<{ generar: []; elegir: [periodo: PeriodoDeReporte] }>();
const periodo = defineModel<PeriodoDeReporte>({ required: true });
const atajos = atajosDePeriodo(new Date());
</script>

<template>
  <TarjetaBase class="space-y-3 print:hidden">
    <form class="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]" role="search" @submit.prevent="emit('generar')">
      <CampoTexto v-model="periodo.desde" etiqueta="Desde" tipo="date" requerido />
      <CampoTexto v-model="periodo.hasta" etiqueta="Hasta" tipo="date" requerido />
      <div class="flex items-end">
        <BotonBase tipo="submit" :icono="Search" :cargando="cargando" class="w-full sm:w-auto">Ver reporte</BotonBase>
      </div>
    </form>
    <p v-if="error" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ error }}</p>
    <div class="flex flex-wrap gap-2" role="group" aria-label="Períodos frecuentes">
      <BotonBase
        v-for="atajo in atajos"
        :key="atajo.clave"
        variante="secundario"
        pequeno
        @click="emit('elegir', atajo.periodo)"
      >
        {{ atajo.texto }}
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
