<script setup lang="ts">
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { detallesDeEncabezado } from '../../composables/documentos/detalles-de-documento';
import { gruposDeNotas } from '../../composables/documentos/notas-de-la-factura';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import LineasDelDocumento from './LineasDelDocumento.vue';
import NotasDelDocumento from './NotasDelDocumento.vue';
import ResumenDeMoneda from './ResumenDeMoneda.vue';
import RetencionesDelDocumento from './RetencionesDelDocumento.vue';
import SeccionDeFicha from './SeccionDeFicha.vue';
import TotalesDelDocumento from './TotalesDelDocumento.vue';

/** Lo que dice el documento: sus datos, totales, líneas, retenciones y notas. */
defineProps<{ ficha: FichaDeDocumento; conceptos: Map<string, string> }>();
</script>

<template>
  <SeccionDeFicha titulo="Datos del documento">
    <DatosDelRegistro :detalles="detallesDeEncabezado(ficha)" />
  </SeccionDeFicha>
  <SeccionDeFicha titulo="Totales">
    <div class="space-y-3">
      <ResumenDeMoneda :ficha="ficha" />
      <TotalesDelDocumento :ficha="ficha" />
    </div>
  </SeccionDeFicha>
  <SeccionDeFicha :titulo="`Líneas (${ficha.lineas.length})`">
    <LineasDelDocumento :lineas="ficha.lineas" :conceptos="conceptos" />
  </SeccionDeFicha>
  <SeccionDeFicha titulo="Retenciones"><RetencionesDelDocumento :retenciones="ficha.retenciones" /></SeccionDeFicha>
  <SeccionDeFicha v-for="grupo in gruposDeNotas(ficha.notas)" :key="grupo.titulo" :titulo="grupo.titulo">
    <NotasDelDocumento :notas="grupo.notas" />
  </SeccionDeFicha>
</template>
