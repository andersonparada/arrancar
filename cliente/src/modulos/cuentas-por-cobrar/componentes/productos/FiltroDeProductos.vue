<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_TIPO } from '../../composables/productos/edicion-de-producto';
import type { FiltroDeProductos } from '../../composables/productos/opciones-de-producto';

/** Buscar por nombre, código o categoría, y acotar por tipo y por activos: con muchos productos, es lo que más se usa. */
const filtro = defineModel<FiltroDeProductos>({ required: true });
const opcionesDeTipo = opcionesDeLista(OPCIONES_DE_TIPO, true).map((opcion) =>
  opcion.valor === null ? { ...opcion, texto: 'Todos los tipos' } : opcion,
);
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end" role="search">
    <CampoTexto
      v-model="filtro.texto"
      etiqueta="Buscar"
      tipo="search"
      placeholder="Nombre, código o categoría"
      autocompletar="off"
    />
    <CampoSelector v-model="filtro.tipo" etiqueta="Tipo" :opciones="opcionesDeTipo" />
    <CampoInterruptor v-model="filtro.soloActivos" etiqueta="Solo activos" />
  </div>
</template>
