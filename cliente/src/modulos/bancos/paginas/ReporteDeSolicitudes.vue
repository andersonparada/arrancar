<script setup lang="ts">
import { computed } from 'vue';
import { ShieldCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import FiltrosDelReporteDeSolicitudes from '../componentes/solicitudes/FiltrosDelReporteDeSolicitudes.vue';
import TablaDeSolicitudesDelReporte from '../componentes/solicitudes/TablaDeSolicitudesDelReporte.vue';
import TotalesDeSolicitudes from '../componentes/solicitudes/TotalesDeSolicitudes.vue';
import { usarReferenciasDeCuenta } from '../composables/cuentas-bancarias/referencias-de-cuenta';
import { filtroDelReporte } from '../composables/solicitudes/filtros-del-reporte-de-solicitudes';
import { usarReporteDeSolicitudes } from '../composables/solicitudes/usar-reporte-de-solicitudes';
import { apiReporteDeSolicitudes } from '../servicios/reporte-de-solicitudes.api';
import { VENTANAS_BANCOS } from '../textos';
import { TEXTOS_DE_APROBACIONES } from '../textos-de-aprobaciones';

const PERMISOS_DE_INTERCAMBIO = { exportar: 'bancos.solicitudes.exportar' };
const ventana = VENTANAS_BANCOS.reporteDeSolicitudes;
const sesion = usarSesion();
const { filtros, reporte, cargando, errorDelRango } = usarReporteDeSolicitudes();
const { filtroDeCuenta: opcionesDeCuenta } = usarReferenciasDeCuenta();
const intercambio = usarIntercambio(apiReporteDeSolicitudes.intercambio, async () => {});

const periodo = computed(() => `${formatearFecha(filtros.desde)} — ${formatearFecha(filtros.hasta)}`);
const imprimir = (): void => window.print();
const exportar = (): Promise<void> => intercambio.exportar(filtroDelReporte(filtros));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="exportar" />
      <BotonBase variante="secundario" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>

    <FiltrosDelReporteDeSolicitudes
      v-model="filtros"
      :opciones-de-cuenta="opcionesDeCuenta"
      :error-del-rango="errorDelRango"
      class="print:hidden"
    />

    <TarjetaBase class="hidden print:block print:shadow-none print:ring-0">
      <h2 class="text-lg font-semibold">{{ ventana.titulo }}</h2>
      <p class="mt-1 text-sm">{{ formatearTexto(sesion.empresa?.nombre) }} — {{ periodo }}</p>
    </TarjetaBase>

    <p v-if="cargando" class="text-sm text-tierra-500 print:hidden">Cargando…</p>
    <template v-else>
      <TotalesDeSolicitudes :totales="reporte.totales" />
      <EstadoVacio
        v-if="!reporte.filas.length"
        :icono="ShieldCheck"
        titulo="No hay solicitudes con esos filtros"
        descripcion="Prueba con otro rango de fechas, otra cuenta u otro estado."
      />
      <TablaDeSolicitudesDelReporte v-else :filas="reporte.filas" />
    </template>
    <p class="text-xs text-tierra-500 dark:text-tierra-300">{{ TEXTOS_DE_APROBACIONES.noSustituyeFirmas }}</p>
  </div>
</template>
