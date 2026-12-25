<script setup lang="ts">
import { FileSpreadsheet, Printer, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import type { DefinicionDeEstado, FiltrosDeEstado } from '../composables/estados-de-pantalla';
import type { EncabezadoDeEstado } from '../servicios/estados.api';
import FiltrosDelEstado from './FiltrosDelEstado.vue';
import FirmasDelEstado from './FirmasDelEstado.vue';

/**
 * Lo que comparten todos los estados: título, filtros, impresión, avisos de carga y de error, el rótulo del marco y las
 * firmas. El contenido propio de cada estado entra por el espacio por omisión cuando ya hay datos.
 */
defineProps<{
  definicion: DefinicionDeEstado;
  estado: EncabezadoDeEstado | null;
  cargando: boolean;
  error: string | null;
  errorDeLosFiltros: string | null;
  lineasParaImprimir: string[];
  /** Solo los estados que tienen Excel, a quien puede exportar. */
  puedeExportar?: boolean;
  exportando?: boolean;
}>();
defineEmits<{ imprimir: []; reintentar: []; exportar: [] }>();
const filtros = defineModel<FiltrosDeEstado>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="definicion.titulo" :descripcion="definicion.descripcion" class="print:hidden">
      <BotonBase variante="secundario" :icono="Printer" :deshabilitado="!estado" @click="$emit('imprimir')">
        Imprimir
      </BotonBase>
      <BotonBase
        v-if="puedeExportar"
        variante="secundario"
        :icono="FileSpreadsheet"
        :deshabilitado="!estado"
        :cargando="exportando"
        @click="$emit('exportar')"
      >
        Exportar a Excel
      </BotonBase>
    </EncabezadoPagina>
    <FiltrosDelEstado v-model="filtros" :tipo="definicion.filtro" :error="errorDeLosFiltros" class="print:hidden" />
    <EncabezadoDeImpresion :titulo="definicion.titulo" :lineas="lineasParaImprimir" />

    <EstadoVacio
      v-if="error"
      :icono="TriangleAlert"
      titulo="No se pudo armar el estado"
      :descripcion="`${error} Revise su conexión e intente de nuevo.`"
      class="print:hidden"
    >
      <BotonBase @click="$emit('reintentar')">Reintentar</BotonBase>
    </EstadoVacio>
    <div
      v-else-if="cargando && !estado"
      class="h-40 animate-pulse rounded-xl bg-tierra-100 dark:bg-tierra-800"
      role="status"
    >
      <span class="sr-only">Armando el estado</span>
    </div>
    <div v-else-if="estado" :aria-busy="cargando" :class="{ 'opacity-60': cargando }">
      <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300 print:hidden">{{ estado.rotulo }}</p>
      <slot />
      <FirmasDelEstado :firmantes="estado.firmantes" />
    </div>
  </div>
</template>
