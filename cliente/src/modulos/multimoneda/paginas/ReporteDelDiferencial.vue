<script setup lang="ts">
import { Scale } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import FiltrosDelDiferencial from '../componentes/diferencial/FiltrosDelDiferencial.vue';
import PieDelDiferencial from '../componentes/diferencial/PieDelDiferencial.vue';
import TablaDelDiferencial from '../componentes/diferencial/TablaDelDiferencial.vue';
import TarjetaDelDiferencial from '../componentes/diferencial/TarjetaDelDiferencial.vue';
import TotalesPorNaturaleza from '../componentes/diferencial/TotalesPorNaturaleza.vue';
import { cifrasDelReporte, lineasDeImpresion } from '../composables/diferencial/etiquetas-del-diferencial';
import { nombreDelMes } from '../composables/diferencial/filtros-del-diferencial';
import { usarDiferencial } from '../composables/diferencial/usar-diferencial';
import { VENTANAS_MULTIMONEDA } from '../textos';

const PERMISOS_DE_INTERCAMBIO = { exportar: 'multimoneda.diferencial.exportar' };
const ventana = VENTANAS_MULTIMONEDA.diferencial;
const d = usarDiferencial();
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" class="print:hidden">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="d.exportar" />
      <BotonBase variante="secundario" :deshabilitado="!d.reporte.value" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <FiltrosDelDiferencial
      v-model="d.filtros"
      :opciones-de-moneda="d.opciones.value"
      :error-del-mes="d.errorDelMes.value"
      class="print:hidden"
    />

    <p v-if="d.cargando.value && !d.reporte.value" class="text-sm text-tierra-600" role="status">Calculando…</p>
    <div v-else-if="d.errorDeConsulta.value" class="space-y-2 print:hidden" role="alert">
      <p class="text-sm text-red-700 dark:text-red-400">{{ d.errorDeConsulta.value }}</p>
      <BotonBase variante="secundario" @click="d.reintentar">Reintentar</BotonBase>
    </div>
    <EstadoVacio
      v-else-if="d.errorDelMes.value"
      :icono="Scale"
      titulo="Falta el mes"
      :descripcion="d.errorDelMes.value"
    />
    <template v-else-if="d.reporte.value">
      <EncabezadoDeImpresion :titulo="ventana.titulo" :lineas="lineasDeImpresion(d.reporte.value)" />
      <div :class="{ 'opacity-60': d.cargando.value }" :aria-busy="d.cargando.value" class="space-y-4">
        <EstadoVacio
          v-if="!d.reporte.value.filas.length"
          :icono="Scale"
          :titulo="`Sin partidas en moneda extranjera en ${nombreDelMes(d.reporte.value.mes)}`"
          descripcion="No hay cuentas, cuentas por pagar ni conversiones con saldo o movimiento en otra moneda. Pruebe con otro mes."
        />
        <template v-else>
          <TotalesDelReporte
            titulo="Totales del diferencial, en quetzales"
            :totales="cifrasDelReporte(d.reporte.value.totales, d.conReversion.value, formatearMonto)"
          />
          <TotalesPorNaturaleza :totales="d.reporte.value.totalesPorNaturaleza" :con-reversion="d.conReversion.value" />
          <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden print:hidden">
            <li v-for="fila in d.reporte.value.filas" :key="`${fila.recurso}-${fila.registroId}-${fila.naturaleza}`">
              <TarjetaDelDiferencial :fila="fila" :con-reversion="d.conReversion.value" />
            </li>
          </ul>
          <div class="hidden xl:block print:block">
            <TablaDelDiferencial :filas="d.reporte.value.filas" :con-reversion="d.conReversion.value" />
          </div>
        </template>
        <PieDelDiferencial :reporte="d.reporte.value" />
      </div>
    </template>
  </div>
</template>
