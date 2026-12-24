<script setup lang="ts">
import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { computed } from 'vue';
import { FileSpreadsheet, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AvisoDeImpresionDePlanilla from '../componentes/reporte-de-planilla/AvisoDeImpresionDePlanilla.vue';
import ResumenDeReporteDePlanilla from '../componentes/reporte-de-planilla/ResumenDeReporteDePlanilla.vue';
import TablaDeReporteDePlanilla from '../componentes/reporte-de-planilla/TablaDeReporteDePlanilla.vue';
import {
  avisoDeImpresion,
  NOMBRES_DE_ESTADO,
  puedeImprimirRecibos,
} from '../composables/reporte-de-planilla/edicion-de-reporte-de-planilla';
import { usarImpresionDePlanilla } from '../composables/reporte-de-planilla/usar-impresion-de-planilla';
import { usarReporteDePlanilla } from '../composables/reporte-de-planilla/usar-reporte-de-planilla';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.reporteDePlanilla;
const PERMISOS_DE_INTERCAMBIO = { exportar: 'planilla.reportes.exportar' };
const sesion = usarSesion();
const { opciones, planillaId, planilla, reporte, cargandoLista, cargandoReporte, errorDelReporte } =
  usarReporteDePlanilla();
const { imprimiendo, imprimirRecibos, exportar } = usarImpresionDePlanilla();

const verMontos = computed(() => sesion.puede('planilla.montos.ver') && sesion.puede('planilla.reportes.ver'));
const puedeVerRecibos = computed(() => verMontos.value && sesion.puede('planilla.planillas.ver'));
const aviso = computed(() => (reporte.value ? avisoDeImpresion(reporte.value.planilla.estado) : null));
const lineasDeImpresion = computed(() => {
  const datos = reporte.value?.planilla;
  if (!datos) return [];
  const periodo = `Planilla ${numeroConAnio(datos.numero, datos.anio)} · ${datos.grupo} · ${NOMBRES_DE_ESTADO[datos.estado]}`;
  return [
    periodo,
    `Período: ${formatearFecha(datos.desde)} al ${formatearFecha(datos.hasta)} · Pago: ${formatearFecha(datos.fechaDePago)}`,
  ];
});
const imprimir = (): void => window.print();
const alExportar = (): Promise<void> => exportar(planillaId.value!);
const alImprimirRecibos = (): Promise<void> => imprimirRecibos(planillaId.value!);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" class="print:hidden">
      <template v-if="verMontos && planilla">
        <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="alExportar" />
        <BotonBase variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
        <BotonBase
          v-if="puedeVerRecibos && puedeImprimirRecibos(planilla.estado)"
          :icono="FileSpreadsheet"
          :cargando="imprimiendo"
          @click="alImprimirRecibos"
        >
          Imprimir recibos
        </BotonBase>
      </template>
    </EncabezadoPagina>

    <EstadoVacio
      v-if="!verMontos"
      :icono="FileSpreadsheet"
      titulo="Falta el permiso para ver montos"
      descripcion="Este reporte es todo dinero. Pida a quien administra los roles los permisos «Ver montos de la planilla» y «Ver reportes de planilla»."
    />
    <p v-else-if="cargandoLista" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!opciones.length"
      :icono="FileSpreadsheet"
      titulo="Todavía no hay planillas"
      descripcion="Cuando se cree y se calcule una planilla, aquí verá sus recibos con cada concepto en su columna."
    />
    <template v-else>
      <TarjetaBase class="print:hidden">
        <CampoSelector v-model="planillaId" etiqueta="Planilla" :opciones="opciones" />
      </TarjetaBase>
      <AvisoDeImpresionDePlanilla v-if="aviso" :mensaje="aviso" />
      <p v-if="cargandoReporte" class="text-sm text-tierra-500 print:hidden">Armando el reporte…</p>
      <p v-else-if="errorDelReporte" role="alert" class="text-sm text-red-700 dark:text-red-300">
        {{ errorDelReporte }}
      </p>
      <EstadoVacio
        v-else-if="reporte && !reporte.filas.length"
        :icono="FileSpreadsheet"
        titulo="Esta planilla no tiene recibos"
        descripcion="Todavía no se calculó o ningún trabajador devengó en el período. Calcule la planilla para ver aquí sus recibos."
      />
      <template v-else-if="reporte">
        <EncabezadoDeImpresion :titulo="ventana.titulo" :lineas="lineasDeImpresion" />
        <ResumenDeReporteDePlanilla :reporte="reporte" />
        <TablaDeReporteDePlanilla :reporte="reporte" />
      </template>
    </template>
  </div>
</template>
