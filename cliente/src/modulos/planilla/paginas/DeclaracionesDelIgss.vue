<script setup lang="ts">
import { usarDeclaraciones } from '../composables/declaraciones/usar-declaraciones';
import AvisosDeDeclaraciones from '../componentes/declaraciones/AvisosDeDeclaraciones.vue';
import ListaDeDeclaraciones from '../componentes/declaraciones/ListaDeDeclaraciones.vue';
import PrepararLaDeclaracion from '../componentes/declaraciones/PrepararLaDeclaracion.vue';
import VistaPreviaDeDeclaracion from '../componentes/declaraciones/VistaPreviaDeDeclaracion.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.declaraciones;
const datos = usarDeclaraciones();
const { preparacion } = datos;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <p v-if="datos.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-else>
      <AvisosDeDeclaraciones :avisos="datos.avisos.value" titulo="Pendiente con el IGSS y la SAT" />
      <PrepararLaDeclaracion
        v-if="datos.puedePreparar.value"
        v-model="preparacion.mes.value"
        :error="preparacion.errores.value.mes"
        :enviando="preparacion.enviando.value"
        @preparar="preparacion.preparar"
      />
      <VistaPreviaDeDeclaracion
        v-if="preparacion.vistaPrevia.value"
        :vista="preparacion.vistaPrevia.value"
        @cerrar="preparacion.vistaPrevia.value = null"
      />
      <ListaDeDeclaraciones :declaraciones="datos.declaraciones.value" :puede-preparar="datos.puedePreparar.value" />
    </template>
  </div>
</template>
