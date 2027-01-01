<script setup lang="ts">
import { FileSpreadsheet, Printer, ReceiptText } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import FiltrosDeComprasPagadas from '../componentes/pagos/FiltrosDeComprasPagadas.vue';
import ListaDePagadas from '../componentes/pagos/ListaDePagadas.vue';
import { usarComprasPagadas } from '../composables/pagos/usar-compras-pagadas';
import { VENTANA_DE_COMPRAS_PAGADAS as textos } from '../textos-de-compras-pagadas';

const vista = usarComprasPagadas();
const imprimir = () => window.print();
</script>

<template>
  <div class="min-w-0 space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion">
      <div class="flex flex-wrap gap-2 print:hidden">
        <BotonBase
          v-permiso="'libro-de-compras.compras-pagadas.exportar'"
          variante="secundario"
          :icono="FileSpreadsheet"
          :deshabilitado="vista.descargando.value || !vista.datos.value.filas.length"
          @click="vista.exportar"
        >
          {{ textos.exportar }}
        </BotonBase>
        <BotonBase
          variante="secundario"
          :icono="Printer"
          :deshabilitado="!vista.datos.value.filas.length"
          @click="imprimir"
        >
          {{ textos.imprimir }}
        </BotonBase>
      </div>
    </EncabezadoPagina>
    <EncabezadoDeImpresion :titulo="textos.titulo" :lineas="vista.lineas.value" />
    <FiltrosDeComprasPagadas v-model="vista.filtros.value" :usuarios="vista.usuarios.value" />
    <p v-if="vista.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="vista.fallo.value" class="text-sm" role="alert">
      No se pudo traer la lista.
      <button type="button" class="font-medium underline" @click="vista.cargar">Reintentar</button>
    </p>
    <ListaDePagadas v-else-if="vista.datos.value.filas.length" :lista="vista.datos.value" />
    <EstadoVacio v-else :icono="ReceiptText" :titulo="textos.vacio" :descripcion="textos.vacioAyuda" />
  </div>
</template>
