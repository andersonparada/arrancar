<script setup lang="ts">
import { computed } from 'vue';
import { Printer, UserCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import FiltrosDeReporte from '../componentes/reportes/FiltrosDeReporte.vue';
import HojaDeResponsiva from '../componentes/reportes/HojaDeResponsiva.vue';
import { DEFINICION_DE_RESPONSIVA as definicion } from '../composables/reportes/definiciones';
import { usarReporte } from '../composables/reportes/usar-reporte';
import type { ResponsivaPorResponsable } from '../servicios/tipos-de-reportes-de-bienes';

const PERMISOS_DE_INTERCAMBIO = { exportar: 'activos-fijos.reportes.exportar' };
const SIN_RESPONSIVAS: ResponsivaPorResponsable = { titulo: definicion.titulo, fecha: '', responsables: [] };

const reporte = usarReporte(definicion, (datos) => datos as ResponsivaPorResponsable, SIN_RESPONSIVAS);
const { resultado, cargando, filtros, catalogos } = reporte;
const hojas = computed(() => resultado.value.responsables);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="definicion.titulo" :descripcion="definicion.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="reporte.exportar" />
      <BotonBase :icono="Printer" :deshabilitado="!hojas.length" @click="reporte.imprimir">
        Imprimir {{ hojas.length > 1 ? `las ${hojas.length} responsivas` : 'la responsiva' }}
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeReporte
      v-model="filtros"
      :campos="definicion.campos"
      :opciones-de="catalogos.opcionesDe"
      :error="reporte.errorDeLosFiltros.value"
      class="print:hidden"
    />

    <p v-if="reporte.errorDelServidor.value" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ reporte.errorDelServidor.value }}
    </p>
    <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!hojas.length"
      :icono="UserCheck"
      titulo="Nadie tiene bienes a su cargo con estos filtros"
      descripcion="Aquí salen los bienes en uso que tienen un responsable. Quite el filtro o entregue bienes con un traslado."
    />
    <template v-else>
      <HojaDeResponsiva
        v-for="hoja in hojas"
        :key="hoja.responsable"
        :titulo="resultado.titulo"
        :fecha="resultado.fecha"
        :responsiva="hoja"
      />
    </template>
  </div>
</template>
