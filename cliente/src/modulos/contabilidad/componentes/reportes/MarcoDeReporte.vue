<script setup lang="ts">
import { FileSpreadsheet, FileSearch, Printer, Search, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';

/**
 * El marco común de los reportes de contabilidad: título, filtros (Enter o «Ver reporte» lo arma), estados de carga y de
 * fallo, y el encabezado con la empresa que sale solo en papel. Lo que cambia de un reporte a otro va en los espacios
 * `filtros`, `acciones` (botones del encabezado), `aviso` (lo que se ve haya o no reporte) y el principal. Un reporte no se importa; Excel pide el permiso `contabilidad.reportes.exportar`.
 */
defineProps<{
  titulo: string;
  descripcion: string;
  /** Los filtros que se usaron, ya escritos, para el encabezado de papel. */
  lineasDeImpresion: string[];
  hayReporte: boolean;
  cargando: boolean;
  error: string | null;
  /** Con permiso de exportar aparece «Exportar a Excel» junto a «Imprimir». */
  puedeExportar?: boolean;
  exportando?: boolean;
}>();
const emit = defineEmits<{ generar: []; exportar: [] }>();
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="titulo" :descripcion="descripcion" class="print:hidden">
      <slot name="acciones" />
      <BotonBase v-if="hayReporte" variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      <BotonBase
        v-if="hayReporte && puedeExportar"
        variante="secundario"
        :icono="FileSpreadsheet"
        :cargando="exportando"
        @click="emit('exportar')"
      >
        Exportar a Excel
      </BotonBase>
    </EncabezadoPagina>

    <TarjetaBase class="print:hidden">
      <form
        class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        role="search"
        @submit.prevent="emit('generar')"
      >
        <slot name="filtros" />
        <div class="flex items-end">
          <BotonBase tipo="submit" :icono="Search" :cargando="cargando" class="w-full sm:w-auto">Ver reporte</BotonBase>
        </div>
      </form>
    </TarjetaBase>

    <slot name="aviso" />

    <p v-if="cargando" class="text-sm text-tierra-600 dark:text-tierra-300 print:hidden" role="status">
      Armando el reporte…
    </p>
    <div
      v-if="error"
      class="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-100 dark:ring-red-800 print:hidden"
      role="alert"
    >
      <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{{ error }}</span>
    </div>

    <div v-if="hayReporte" :class="{ 'opacity-60': cargando }" :aria-busy="cargando">
      <p class="hidden border border-tierra-500 px-2 py-1 text-center text-xs font-bold uppercase print:block">
        COPIA — sin validez de folio
      </p>
      <EncabezadoDeImpresion :titulo="titulo" :lineas="lineasDeImpresion" />
      <slot />
    </div>
    <EstadoVacio
      v-else-if="!cargando && !error"
      :icono="FileSearch"
      titulo="Elija los filtros y pulse «Ver reporte»"
      descripcion="El reporte se arma con lo que haya registrado hasta ese momento. Después podrá imprimirlo."
      class="print:hidden"
    />
  </div>
</template>
