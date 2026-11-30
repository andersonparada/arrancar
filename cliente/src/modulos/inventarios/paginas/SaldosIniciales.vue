<script setup lang="ts">
import { computed } from 'vue';
import { PackageOpen, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import ElegirMetodoDeCosteo from '../componentes/costeo/ElegirMetodoDeCosteo.vue';
import GrupoDeSaldos from '../componentes/saldos-iniciales/GrupoDeSaldos.vue';
import PanelDeLaCarga from '../componentes/saldos-iniciales/PanelDeLaCarga.vue';
import VentanaDeSaldoInicial from '../componentes/saldos-iniciales/VentanaDeSaldoInicial.vue';
import { usarSaldosIniciales } from '../composables/saldos-iniciales/usar-saldos-iniciales';
import { usarVentanaDeSaldo } from '../composables/saldos-iniciales/usar-ventana-de-saldo';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.saldosIniciales;
const {
  datos,
  cargando,
  recargar,
  busqueda,
  puedeVerCostos,
  estado,
  sePuedeCapturar,
  modo,
  grupos,
  conFechaDeCapa,
  intercambio,
  eliminar,
  elegido,
  enviandoMetodo,
  guardarMetodo,
} = usarSaldosIniciales();
const saldo = usarVentanaDeSaldo({ recargar });
const fechaDelSaldo = computed(() => datos.value?.fechaDelSaldo ?? null);
/** Exportar lleva costos y solo importa quien puede capturar; el servidor valida igual. */
const permisosDeExcel = computed(() => ({
  exportar: puedeVerCostos ? 'inventarios.saldos-iniciales.exportar' : undefined,
  importar: sePuedeCapturar.value ? 'inventarios.saldos-iniciales.importar' : undefined,
}));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="permisosDeExcel"
        nombre="saldos"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-if="sePuedeCapturar"
        v-permiso="'inventarios.saldos-iniciales.crear'"
        :icono="Plus"
        @click="saldo.abrirNuevo()"
      >
        Agregar renglón
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <template v-else-if="datos && estado">
      <PanelDeLaCarga :pantalla="datos" :estado="estado" :puede-ver-costos="puedeVerCostos" />
      <div v-if="estado === 'sin_metodo'" v-permiso="'inventarios.metodo-de-costeo.elegir'">
        <ElegirMetodoDeCosteo
          v-model="elegido"
          :actual="datos.metodo.metodo"
          :hay-cambio="!!elegido"
          :enviando="enviandoMetodo"
          @guardar="guardarMetodo"
        />
      </div>
      <EstadoVacio
        v-if="!datos.saldos.length && estado !== 'sin_fecha'"
        :icono="PackageOpen"
        titulo="Todavía no hay saldos iniciales"
        descripcion="Si la empresa ya tenía inventario al empezar, cárguelo con «Agregar renglón» o desde un Excel. Si no tenía nada, no hace falta cargar nada."
      />
      <template v-else-if="datos.saldos.length">
        <CampoTexto v-model="busqueda" etiqueta="Buscar" tipo="search" placeholder="Artículo, código, lote o bodega" />
        <p v-if="!grupos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
          Ningún renglón coincide con lo que escribió.
        </p>
        <GrupoDeSaldos
          v-for="grupo in grupos"
          :key="grupo.bodegaId"
          :grupo="grupo"
          :con-fecha-de-capa="conFechaDeCapa"
          :modo="modo"
          @editar="saldo.abrirCorreccion($event, fechaDelSaldo)"
          @eliminar="eliminar"
        />
      </template>
    </template>

    <VentanaDeSaldoInicial
      v-model="saldo.edicion.value"
      :errores="saldo.errores.value"
      :enviando="saldo.enviando.value"
      :opciones-de-articulos="saldo.catalogo.opcionesDeArticulos.value"
      :opciones-de-bodegas="saldo.opcionesDeBodegas.value"
      :opciones-de-unidades="saldo.opcionesDeUnidades.value"
      :reglas="saldo.reglas.value"
      :lotes-existentes="saldo.lotesExistentes.value"
      :ayuda-del-tipo="saldo.ayudaDelTipo.value"
      :aviso-de-referencias="saldo.avisoDeReferencias.value"
      :fecha-del-saldo="fechaDelSaldo"
      :con-fecha-de-capa="conFechaDeCapa"
      @elegir-articulo="saldo.elegirArticulo"
      @guardar="saldo.guardar"
      @cerrar="saldo.cerrar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar saldos iniciales"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
