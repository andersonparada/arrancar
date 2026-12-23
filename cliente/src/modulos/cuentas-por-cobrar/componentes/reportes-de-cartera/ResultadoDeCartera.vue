<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { sinFilas, type TablaDeCartera } from '../../composables/reportes-de-cartera/tabla-de-cartera';
import SeccionAparte from './SeccionAparte.vue';
import TablaDeReporte from './TablaDeCartera.vue';
import TarjetasDeReporte from './TarjetasDeCartera.vue';

/** El reporte ya armado: encabezado de papel, totales, avisos, filas y sus resúmenes. */
const props = defineProps<{ tabla: TablaDeCartera; titulo: string }>();
const conFilas = computed(() => !sinFilas(props.tabla));
const vacio = computed(() => !conFilas.value && !props.tabla.aparte);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoDeImpresion :titulo="titulo" :lineas="tabla.lineas" />
    <p class="text-sm text-tierra-600 print:hidden dark:text-tierra-300">{{ tabla.lineas.join(' · ') }}</p>
    <TotalesDelReporte :titulo="`Totales de ${titulo}`" :totales="tabla.totales" />
    <NotasDelReporte :notas="tabla.avisos" />
    <EstadoVacio
      v-if="vacio"
      :icono="FileSearch"
      titulo="No hay nada que mostrar con estos filtros"
      descripcion="Pruebe con otra fecha, otra clase u otro cliente."
    />
    <template v-if="conFilas">
      <TablaDeReporte :tabla="tabla" :titulo="titulo" />
      <TarjetasDeReporte :tabla="tabla" :titulo="titulo" />
    </template>
    <div v-if="tabla.resumenes.length" class="grid grid-cols-1 gap-4 lg:grid-cols-3 print:grid-cols-3">
      <section v-for="resumen in tabla.resumenes" :key="resumen.titulo" :aria-label="resumen.titulo">
        <h2 class="mb-1 text-sm font-semibold">{{ resumen.titulo }}</h2>
        <dl class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
          <div v-for="total in resumen.cifras" :key="total.etiqueta" class="flex justify-between gap-3 py-1">
            <dt>{{ total.etiqueta }}</dt>
            <dd class="tabular-nums">{{ total.valor }}</dd>
          </div>
        </dl>
      </section>
    </div>
    <SeccionAparte v-if="tabla.aparte" :seccion="tabla.aparte" :lineas="tabla.lineas" />
  </div>
</template>
