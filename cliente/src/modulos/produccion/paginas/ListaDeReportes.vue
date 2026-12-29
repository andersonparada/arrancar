<script setup lang="ts">
import { computed } from 'vue';
import { FileText, Lock } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeReporte from '@/modulos/core/componentes/reportes/TarjetaDeReporte.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { AYUDA_PRODUCCION } from '../ayuda';
import { reportesVisibles } from '../composables/reportes/catalogo-de-reportes';
import { VENTANAS_PRODUCCION } from '../textos';

const ventana = VENTANAS_PRODUCCION.reportes;
const sesion = usarSesion();
const reportes = computed(() => reportesVisibles(sesion));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_PRODUCCION.reportes" />
    <ul v-if="reportes.length" class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="reporte in reportes" :key="reporte.clave">
        <TarjetaDeReporte
          :titulo="reporte.titulo"
          :descripcion="reporte.descripcion"
          :destino="`/produccion/reportes/${reporte.clave}`"
          :icono="FileText"
        />
      </li>
    </ul>
    <EstadoVacio
      v-else
      :icono="Lock"
      titulo="No hay reportes para usted"
      descripcion="Pida a quien administra los usuarios el permiso para ver los costos de lo que se hace aquí."
    />
  </div>
</template>
