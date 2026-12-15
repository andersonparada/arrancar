<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { FiltrosDePuestos } from '../../composables/puestos/filtros-de-puestos';
import { OPCIONES_DE_TIPO_DE_PAGO, opcionesPorNombre } from '../../composables/puestos/opciones-de-puesto';

/** Buscar por nombre o departamento, ver solo un tipo de pago y mostrar o no los inactivos. */
const filtros = defineModel<FiltrosDePuestos>({ required: true });

const tipos = [{ valor: null, texto: 'Todos los tipos' }, ...opcionesPorNombre(OPCIONES_DE_TIPO_DE_PAGO)];
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end" role="search">
    <CampoTexto v-model="filtros.texto" etiqueta="Buscar" tipo="search" placeholder="Nombre o departamento" />
    <CampoSelector v-model="filtros.tipoDePago" etiqueta="Cómo se paga" :opciones="tipos" />
    <CampoInterruptor v-model="filtros.conInactivos" etiqueta="Ver inactivos" />
  </div>
</template>
