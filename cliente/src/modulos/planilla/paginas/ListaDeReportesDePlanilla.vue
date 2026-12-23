<script setup lang="ts">
import { computed } from 'vue';
import { FileSpreadsheet, FileText, Lock } from 'lucide-vue-next';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaDeReporte from '@/modulos/core/componentes/reportes/TarjetaDeReporte.vue';
import {
  TITULOS_DE_GRUPO,
  descripcionDelReporte,
  reportesVisibles,
  type GrupoDeReportes,
} from '../composables/reportes/catalogo-de-reportes';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.reportes;
const sesion = usarSesion();
const grupos = computed(() => {
  const visibles = reportesVisibles((permiso) => sesion.puede(permiso));
  return (Object.keys(TITULOS_DE_GRUPO) as GrupoDeReportes[])
    .map((grupo) => ({ grupo, titulo: TITULOS_DE_GRUPO[grupo], reportes: visibles.filter((r) => r.grupo === grupo) }))
    .filter((g) => g.reportes.length);
});
const verPlanillas = computed(() => sesion.puede('planilla.montos.ver') && sesion.puede('planilla.planillas.ver'));
const sinMontos = computed(() => !sesion.puede('planilla.montos.ver'));
</script>

<template>
  <div class="space-y-6">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <section v-if="verPlanillas" aria-labelledby="reportes-de-planillas" class="space-y-3">
      <h2
        id="reportes-de-planillas"
        class="text-sm font-semibold tracking-wide text-tierra-500 uppercase dark:text-tierra-300"
      >
        Planillas
      </h2>
      <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li>
          <TarjetaDeReporte
            titulo="Planilla del período"
            descripcion="Los recibos de una planilla con cada concepto en su columna."
            destino="/planilla/reportes/planilla-del-periodo"
            :icono="FileSpreadsheet"
          />
        </li>
      </ul>
    </section>

    <section v-for="grupo in grupos" :key="grupo.grupo" :aria-labelledby="`grupo-${grupo.grupo}`" class="space-y-3">
      <h2
        :id="`grupo-${grupo.grupo}`"
        class="text-sm font-semibold tracking-wide text-tierra-500 uppercase dark:text-tierra-300"
      >
        {{ grupo.titulo }}
      </h2>
      <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="reporte in grupo.reportes" :key="reporte.clave">
          <TarjetaDeReporte
            :titulo="reporte.titulo"
            :descripcion="descripcionDelReporte(reporte, sesion.moduloActivo('bancos'))"
            :destino="`/planilla/reportes/${reporte.clave}`"
            :icono="FileText"
          />
        </li>
      </ul>
    </section>

    <p v-if="sinMontos && grupos.length" class="flex items-center gap-2 text-sm text-tierra-600 dark:text-tierra-300">
      <Lock class="size-4 shrink-0" aria-hidden="true" />
      Los demás reportes llevan salarios y piden el permiso «Ver montos de la planilla».
    </p>
    <EstadoVacio
      v-if="!grupos.length && !verPlanillas"
      :icono="Lock"
      titulo="No hay reportes para usted"
      descripcion="Pida a quien administra los roles los permisos «Ver reportes de planilla» y «Ver montos de la planilla»."
    />
  </div>
</template>
