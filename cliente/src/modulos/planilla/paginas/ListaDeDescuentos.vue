<script setup lang="ts">
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PanelDeDescuentos from '../componentes/descuentos/PanelDeDescuentos.vue';
import { usarDescuentos } from '../composables/descuentos/usar-descuentos';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.descuentos;
const pantalla = usarDescuentos();
const { intercambio, puedeExcel } = pantalla;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        v-if="puedeExcel"
        :permisos="{ exportar: 'planilla.descuentos.exportar', importar: 'planilla.descuentos.importar' }"
        nombre="descuentos"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
    </EncabezadoPagina>
    <PanelDeDescuentos :pantalla="pantalla" :nombre-fijo="null" />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar descuentos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
