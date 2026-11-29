<script setup lang="ts">
import { computed } from 'vue';
import { ChartColumn } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import type { TablaDeReporte as Tabla } from '../../composables/reportes/tablas-de-reportes';
import type { ClaveDeReporte } from '../../servicios/reportes.api';
import { REPORTES_DISPONIBLES, VENTANA_DE_REPORTES as textos } from '../../textos-de-reportes';
import TablaDeReporte from './TablaDeReporte.vue';

/** El reporte escogido: su explicación cifras y tabla, o un estado vacío útil si el rango no tiene datos. */
const props = defineProps<{
  reporte: ClaveDeReporte;
  tabla: Tabla | null;
  cargando: boolean;
  bloqueado: boolean;
  fallo?: string | null;
}>();
defineEmits<{ reintentar: [] }>();

const definicion = computed(() => REPORTES_DISPONIBLES.find((item) => item.clave === props.reporte));
const vacio = computed(
  () =>
    props.tabla !== null &&
    props.tabla.filas.length === 0 &&
    props.reporte !== 'ventas-del-anio-del-pequeno-contribuyente',
);
</script>

<template>
  <section
    id="panel-del-reporte"
    role="tabpanel"
    :aria-labelledby="`pestana-reporte-${reporte}`"
    :aria-busy="cargando"
    :class="{ 'opacity-60': cargando }"
  >
    <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300 print:hidden">{{ definicion?.ayuda }}</p>
    <p v-if="bloqueado" class="text-sm text-tierra-500" role="status">{{ textos.corregir }}</p>
    <div v-else-if="fallo" class="space-y-2" role="alert">
      <p class="text-sm text-red-700 dark:text-red-300">{{ fallo }}</p>
      <BotonBase variante="secundario" @click="$emit('reintentar')">{{ textos.reintentar }}</BotonBase>
    </div>
    <p v-else-if="!tabla" class="text-sm text-tierra-500" role="status">{{ textos.cargando }}</p>
    <EstadoVacio
      v-else-if="vacio"
      :icono="ChartColumn"
      :titulo="definicion?.vacio ?? ''"
      :descripcion="textos.vacioAyuda"
    />
    <div v-else class="space-y-4">
      <TotalesDelReporte :totales="tabla.resumen" :titulo="definicion?.titulo ?? ''" />
      <TablaDeReporte :tabla="tabla" :etiqueta="definicion?.titulo ?? ''" />
    </div>
  </section>
</template>
