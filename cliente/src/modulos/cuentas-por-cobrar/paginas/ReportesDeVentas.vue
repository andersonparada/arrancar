<script setup lang="ts">
import { FileX } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { PREFIJO_DE_PERMISO, reportesVisibles } from '../composables/reportes-de-ventas/definiciones-de-reportes';
import { RUTA_DE_REPORTES, VENTANAS_DE_REPORTES_DE_VENTAS } from '../textos-de-reportes-de-ventas';

/** El índice de los reportes: solo los que el usuario puede abrir, por grupo. */
const sesion = usarSesion();
const grupos = reportesVisibles(
  (permiso) => sesion.puede(permiso),
  (clave) => sesion.moduloActivo(clave),
);
</script>

<template>
  <div class="space-y-6">
    <EncabezadoPagina
      :titulo="VENTANAS_DE_REPORTES_DE_VENTAS.titulo"
      :descripcion="VENTANAS_DE_REPORTES_DE_VENTAS.descripcion"
    />
    <EstadoVacio
      v-if="!grupos.length"
      :icono="FileX"
      titulo="No tiene reportes disponibles"
      descripcion="Pida a quien administra los usuarios el permiso de ver reportes de ventas, de cartera o la auditoría."
    />
    <section v-for="grupo in grupos" :key="grupo.titulo" :aria-label="grupo.titulo" class="space-y-2">
      <h2 class="text-sm font-semibold text-tierra-800 dark:text-tierra-100">{{ grupo.titulo }}</h2>
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <li v-for="reporte in grupo.reportes" :key="reporte.clave">
          <TarjetaDeRegistro
            :titulo="reporte.titulo"
            :detalles="[{ etiqueta: 'Qué muestra', valor: reporte.descripcion, largo: true }]"
            :permiso="`${PREFIJO_DE_PERMISO}${reporte.permisos[0]}`"
            :destino="`${RUTA_DE_REPORTES}/${reporte.clave}`"
            solo-lectura
          />
        </li>
      </ul>
    </section>
  </div>
</template>
