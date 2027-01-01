<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import ListaDeDescartadas from '../componentes/recepciones/ListaDeDescartadas.vue';
import ListaPorRecibir from '../componentes/recepciones/ListaPorRecibir.vue';
import PestanasDePorRecibir from '../componentes/recepciones/PestanasDePorRecibir.vue';
import VentanaDeAplicarNota from '../componentes/recepciones/VentanaDeAplicarNota.vue';
import VentanaDeDescarte from '../componentes/recepciones/VentanaDeDescarte.vue';
import VentanaDeDevolucion from '../componentes/recepciones/VentanaDeDevolucion.vue';
import VentanaDeRebaja from '../componentes/recepciones/VentanaDeRebaja.vue';
import VentanaDeRecepcion from '../componentes/recepciones/VentanaDeRecepcion.vue';
import VentanaDeResto from '../componentes/recepciones/VentanaDeResto.vue';
import { usarBandejaPorRecibir } from '../composables/recepciones/usar-bandeja-por-recibir';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.porRecibir;
const bandeja = usarBandejaPorRecibir();
const { pestana, lista, recepcion, devolucion, rebaja, descarte, descartadas, resto, nota } = bandeja;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <PestanasDePorRecibir v-model="pestana" />

    <div id="panel-de-por-recibir" role="tabpanel" :aria-labelledby="`pestana-${pestana}`">
      <label v-if="pestana === 'por-recibir'" class="mb-3 flex min-h-11 items-center gap-2 text-sm">
        <input v-model="lista.notasSinMarca.value" type="checkbox" class="size-5" />
        Ver notas sin marca de inventario (del sistema anterior)
      </label>
      <ListaPorRecibir
        v-if="pestana === 'por-recibir'"
        v-model:busqueda="lista.busqueda.value"
        :documentos="lista.documentos.value"
        :seleccion="lista.seleccion.value"
        :elegidas="lista.elegidas.value.length"
        :cargando="lista.cargando.value"
        :hay-lineas="lista.hayLineas.value"
        :proveedores-por-ligar="bandeja.proveedoresPorLigar.value"
        @alternar="lista.alternar"
        @marcar-documento="lista.marcarDocumento"
        @descartar="descarte.abrir"
        @descartar-resto="resto.abrir"
        @aplicar="nota.abrir"
        @recibir="recepcion.abrir(lista.elegidas.value)"
        @quitar-seleccion="lista.limpiarSeleccion"
      />
      <ListaDeDescartadas
        v-else
        v-model:filtros="descartadas.filtros.value"
        v-model:pagina="descartadas.pagina.value"
        :respuesta="descartadas.respuesta.value"
        :proveedores="descartadas.proveedores.value"
        :error-de-fechas="descartadas.errorDeFechas.value"
        :cargando="descartadas.cargando.value"
        :fallo="descartadas.fallo.value"
        :devolviendo="descartadas.devolviendo.value"
        @devolver="descartadas.devolver"
        @quitar-filtros="descartadas.quitarFiltros"
        @reintentar="descartadas.cargar"
      />
    </div>

    <VentanaDeRecepcion
      v-model="recepcion.edicion.value"
      v-model:otra-entrega="recepcion.otraEntrega.value"
      :catalogo="recepcion.catalogo"
      :aviso-de-referencias="recepcion.avisoDeReferencias.value"
      :opciones-de-bodegas="recepcion.opcionesDeBodegas.value"
      :errores="recepcion.errores.value"
      :enviando="recepcion.enviando.value"
      @cerrar="recepcion.edicion.value.abierta = false"
      @guardar="recepcion.guardar"
      @elegir-articulo="recepcion.alElegirArticulo"
      @dividir="recepcion.dividir"
      @quitar="recepcion.quitar"
    />
    <VentanaDeDevolucion
      v-model="devolucion.edicion.value"
      :errores="devolucion.errores.value"
      :enviando="devolucion.enviando.value"
      @cerrar="devolucion.edicion.value.abierta = false"
      @guardar="devolucion.guardar"
    />
    <VentanaDeRebaja
      v-model="rebaja.edicion.value"
      :errores="rebaja.errores.value"
      :enviando="rebaja.enviando.value"
      @cerrar="rebaja.edicion.value.abierta = false"
      @guardar="rebaja.guardar"
    />
    <VentanaDeAplicarNota :ventana="nota.ventana.value" @cerrar="nota.cerrar" @elegir="nota.elegir" />
    <VentanaDeResto
      v-model="resto.edicion.value"
      :errores="resto.errores.value"
      :enviando="resto.enviando.value"
      @cerrar="resto.edicion.value.abierta = false"
      @guardar="resto.guardar"
      @ir-al-costo="resto.irAlCosto"
    />
    <VentanaDeDescarte
      v-model="descarte.edicion.value"
      :linea="descarte.objetivo.value"
      :resumen="descarte.resumen.value"
      :enviando="descarte.enviando.value"
      :errores="descarte.errores.value"
      @cerrar="descarte.edicion.value.abierta = false"
      @guardar="descarte.guardar"
    />
  </div>
</template>
