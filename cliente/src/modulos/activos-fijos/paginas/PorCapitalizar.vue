<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisoDeSoftware from '../componentes/bandeja/AvisoDeSoftware.vue';
import ListaDeDescartadas from '../componentes/bandeja/ListaDeDescartadas.vue';
import ListaPorCapitalizar from '../componentes/bandeja/ListaPorCapitalizar.vue';
import PestanasDeBandeja from '../componentes/bandeja/PestanasDeBandeja.vue';
import VentanaDeCapitalizar from '../componentes/bandeja/VentanaDeCapitalizar.vue';
import VentanaDeDescarte from '../componentes/bandeja/VentanaDeDescarte.vue';
import SalidasPorCompletar from '../componentes/salidas/SalidasPorCompletar.vue';
import { usarPantallaPorCapitalizar } from '../composables/bandeja/usar-pantalla-por-capitalizar';
import { VENTANAS_ACTIVOS_FIJOS } from '../textos';

const ventana = VENTANAS_ACTIVOS_FIJOS.porCapitalizar;
const { pestana, bandeja, completar, descartes, descartadas, capitalizacion } = usarPantallaPorCapitalizar();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <PestanasDeBandeja v-model="pestana" />

    <div id="panel-de-la-bandeja" role="tabpanel" :aria-labelledby="`pestana-${pestana}`">
      <template v-if="pestana === 'por-capitalizar'">
        <AvisoDeSoftware />
        <SalidasPorCompletar :completar="completar" />
        <ListaPorCapitalizar
          v-model:filtros="bandeja.filtros"
          v-model:texto="bandeja.texto"
          :bandeja="bandeja"
          @capitalizar="capitalizacion.abrir"
          @descartar="descartes.pedir"
        />
      </template>
      <ListaDeDescartadas
        v-else
        v-model:filtros="descartadas.filtros"
        v-model:pagina="descartadas.pagina"
        :descartadas="descartadas"
      />
    </div>

    <VentanaDeCapitalizar
      :abierta="capitalizacion.abierta"
      :lineas="capitalizacion.lineas"
      :partes="capitalizacion.partes"
      :errores="capitalizacion.errores"
      :catalogos="capitalizacion.catalogos"
      :resumen="capitalizacion.resumen"
      :fecha-de-inicio="bandeja.datos.fechaDeInicio"
      :enviando="capitalizacion.enviando"
      @cerrar="capitalizacion.abierta = false"
      @confirmar="capitalizacion.confirmar"
      @repartir="capitalizacion.repartir"
      @quitar="capitalizacion.quitar"
    />
    <VentanaDeDescarte
      v-model="descartes.edicion"
      v-model:motivo="descartes.motivo"
      :abierta="descartes.linea !== null"
      :texto="descartes.texto"
      :pedido="descartes.propuesta"
      :errores="descartes.errores"
      :cargando="descartes.cargando"
      :enviando="descartes.enviando"
      @cerrar="descartes.cerrar"
      @confirmar="descartes.confirmar"
    />
  </div>
</template>
