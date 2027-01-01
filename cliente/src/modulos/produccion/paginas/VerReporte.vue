<script setup lang="ts">
import { computed, toRef } from 'vue';
import { FileX, Lock, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import FiltroDePeriodo from '@/modulos/core/componentes/reportes/FiltroDePeriodo.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import FiltroDeReceta from '../componentes/reportes/FiltroDeReceta.vue';
import RendimientoArmado from '../componentes/reportes/RendimientoArmado.vue';
import ReporteArmado from '../componentes/reportes/ReporteArmado.vue';
import ReporteRelacionado from '../componentes/reportes/ReporteRelacionado.vue';
import { puedeVerElReporte, reporteDe } from '../composables/reportes/catalogo-de-reportes';
import { usarReporteDeProduccion } from '../composables/reportes/usar-reporte-de-produccion';
import { VENTANAS_PRODUCCION } from '../textos';

const props = defineProps<{ clave: string }>();
const PERMISOS = { exportar: 'produccion.reportes.exportar' };
const sesion = usarSesion();
const definicion = computed(() => reporteDe(props.clave, sesion));
const disponible = computed(() => !!definicion.value && puedeVerElReporte(definicion.value, sesion));
const r = usarReporteDeProduccion(toRef(props, 'clave'), disponible);
const { periodo, recetaId, reporte, cargando, error, errorDeFechas } = r;
const volver = { texto: VENTANAS_PRODUCCION.reportes.titulo, ruta: '/produccion/reportes' };
const imprimir = (): void => window.print();
</script>

<template>
  <EstadoVacio
    v-if="!definicion"
    :icono="FileX"
    titulo="Ese reporte no existe"
    descripcion="Puede que la dirección esté mal escrita. Elija uno de la lista de reportes."
  />
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="definicion.titulo"
      :descripcion="definicion.descripcion"
      :volver="volver"
      class="print:hidden"
    >
      <template v-if="reporte">
        <AccionesDeIntercambio :permisos="PERMISOS" @exportar="r.exportar" />
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </template>
    </EncabezadoPagina>
    <EstadoVacio
      v-if="!disponible"
      :icono="Lock"
      titulo="Falta el permiso para ver costos"
      descripcion="Este reporte lleva cifras de dinero. Pida a quien administra los usuarios el permiso de ver costos."
    />
    <template v-else>
      <FiltroDePeriodo
        v-model="periodo"
        :error="errorDeFechas"
        :cargando="cargando"
        @generar="r.generar"
        @elegir="r.elegirPeriodo"
      />
      <FiltroDeReceta :recetas="reporte?.recetas ?? []" :elegida="recetaId" @elegir="r.elegirReceta" />
      <ReporteRelacionado :clave="clave" :periodo="periodo" />
      <p v-if="cargando && !reporte" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
      <p v-if="error" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ error }}</p>
      <component
        :is="reporte.clave === 'rendimiento' ? RendimientoArmado : ReporteArmado"
        v-if="reporte"
        :reporte="reporte"
        :aria-busy="cargando"
      />
    </template>
  </div>
</template>
