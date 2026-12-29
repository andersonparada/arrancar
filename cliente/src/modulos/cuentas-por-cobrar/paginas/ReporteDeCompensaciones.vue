<script setup lang="ts">
import { FileSearch, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import FiltrosDeCompensaciones from '../componentes/compensaciones/FiltrosDeCompensaciones.vue';
import TablaDeCompensaciones from '../componentes/compensaciones/TablaDeCompensaciones.vue';
import { usarReporteDeCompensaciones } from '../composables/compensaciones/usar-reporte-de-compensaciones';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from '../textos-de-compensaciones';

/** «Compensaciones por período»: se ve, se imprime y se lleva a Excel. */
const r = usarReporteDeCompensaciones();
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="TEXTOS.reporte" :descripcion="TEXTOS.descripcionDelReporte">
      <AccionesDeIntercambio
        v-if="r.hayFilas.value"
        :permisos="{ exportar: 'cuentas-por-cobrar.compensaciones.exportar' }"
        nombre="a Excel"
        @exportar="r.exportar"
      />
      <BotonBase v-if="r.hayFilas.value" variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <form class="print:hidden" novalidate @submit.prevent="r.ver">
      <FiltrosDeCompensaciones v-model="r.filtros" :clientes="r.clientes.value" />
      <BotonBase tipo="submit" :cargando="r.cargando.value">Ver reporte</BotonBase>
    </form>
    <TablaDeCompensaciones v-if="r.reporte.value && r.hayFilas.value" :reporte="r.reporte.value" />
    <EstadoVacio
      v-else-if="r.reporte.value"
      :icono="FileSearch"
      titulo="No hay compensaciones en ese período"
      descripcion="Cambie las fechas o la persona y pulse «Ver reporte»."
    />
  </div>
</template>
