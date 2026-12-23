<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch, FileX, Printer } from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import FiltrosDeCartera from '../componentes/reportes-de-cartera/FiltrosDeCartera.vue';
import ResultadoDeCartera from '../componentes/reportes-de-cartera/ResultadoDeCartera.vue';
import { usarReporteDeCartera } from '../composables/reportes-de-cartera/usar-reporte-de-cartera';

const props = defineProps<{ reporte: string }>();
const consulta = useRoute().query.clienteId;
const clienteInicial = computed(() => (typeof consulta === 'string' ? consulta : ''));
const { definicion, filtros, errores, referencias, estado, generar, exportar } = usarReporteDeCartera(
  computed(() => props.reporte),
  clienteInicial,
);
const imprimir = (): void => window.print();
</script>

<template>
  <div v-if="definicion" class="space-y-4">
    <EncabezadoPagina
      :titulo="estado.tabla?.titulo ?? definicion.titulo"
      :descripcion="definicion.descripcion"
      class="print:hidden"
    >
      <AccionesDeIntercambio
        v-if="estado.exportable"
        :permisos="{ exportar: 'cuentas-por-cobrar.reportes-de-cartera.exportar' }"
        nombre="a Excel"
        @exportar="exportar"
      />
      <BotonBase v-if="estado.tabla" variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeCartera
      v-model="filtros"
      :campos="definicion.campos"
      :errores="errores"
      :cargando="estado.cargando"
      :opciones-de-clientes="referencias.opcionesDeClientes.value"
      :opciones-de-cuentas="referencias.opcionesDeCuentas.value"
      :con-clientes="referencias.hayClientes"
      :con-cuentas="referencias.hayCuentas.value"
      @generar="generar"
    />

    <p v-if="estado.cargando" class="text-sm text-tierra-500" role="status">Armando el reporte…</p>
    <EstadoVacio
      v-else-if="estado.error"
      :icono="FileX"
      titulo="No se pudo mostrar el reporte"
      :descripcion="estado.error"
    />
    <ResultadoDeCartera
      v-else-if="estado.tabla"
      :tabla="estado.tabla"
      :titulo="estado.tabla.titulo ?? definicion.titulo"
    />
    <EstadoVacio
      v-else
      :icono="FileSearch"
      titulo="Elija los filtros y pulse «Ver reporte»"
      descripcion="Después podrá imprimirlo o llevarlo a Excel con los mismos filtros."
      class="print:hidden"
    />
  </div>
  <EstadoVacio v-else :icono="FileX" titulo="Ese reporte no existe" descripcion="Elija uno del menú Reportes." />
</template>
