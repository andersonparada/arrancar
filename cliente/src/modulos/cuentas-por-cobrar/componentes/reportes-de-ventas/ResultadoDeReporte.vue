<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch, TriangleAlert } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { sinFilas } from '../../composables/reportes-de-cartera/tabla-de-cartera';
import type { VistaDeReporte } from '../../composables/reportes-de-ventas/vista-de-reporte';
import TablaDeReporte from '../reportes-de-cartera/TablaDeCartera.vue';
import TarjetasDeReporte from '../reportes-de-cartera/TarjetasDeCartera.vue';

/** El reporte armado: encabezado de papel, la marca PARCIAL, totales, notas y cada sección. */
const props = defineProps<{ vista: VistaDeReporte }>();
const vacio = computed(() => props.vista.secciones.every(({ tabla }) => sinFilas(tabla)));
const lineasDePapel = computed(() => [...(props.vista.parcial ? ['PARCIAL'] : []), ...props.vista.lineas]);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoDeImpresion :titulo="vista.titulo" :lineas="lineasDePapel" />
    <p class="text-sm text-tierra-600 print:hidden dark:text-tierra-300">{{ vista.lineas.join(' · ') }}</p>
    <p
      v-if="vista.parcial"
      class="flex items-center gap-2 rounded-xl bg-trigo-100 px-4 py-2 text-sm font-semibold text-tierra-900 print:hidden"
      role="status"
    >
      <TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
      PARCIAL: no incluye todo lo de la empresa.
    </p>
    <TotalesDelReporte :titulo="`Totales de ${vista.titulo}`" :totales="vista.totales" />
    <NotasDelReporte :notas="vista.avisos" />
    <EstadoVacio
      v-if="vacio"
      :icono="FileSearch"
      :titulo="vista.sinDatos?.titulo ?? 'No hay nada que mostrar con estos filtros'"
      :descripcion="vista.sinDatos?.descripcion ?? 'Pruebe con otro período o quite algún filtro.'"
    />
    <template v-else>
      <section v-for="seccion in vista.secciones" :key="seccion.titulo" class="space-y-2" :aria-label="seccion.titulo">
        <h2 class="text-sm font-semibold text-tierra-800 dark:text-tierra-100">{{ seccion.titulo }}</h2>
        <NotasDelReporte v-if="seccion.notas" :notas="seccion.notas" />
        <p v-if="sinFilas(seccion.tabla)" class="text-sm text-tierra-500 dark:text-tierra-300">Sin registros.</p>
        <template v-else>
          <TablaDeReporte :tabla="seccion.tabla" :titulo="seccion.titulo" />
          <TarjetasDeReporte :tabla="seccion.tabla" :titulo="seccion.titulo" />
        </template>
      </section>
    </template>
  </div>
</template>
