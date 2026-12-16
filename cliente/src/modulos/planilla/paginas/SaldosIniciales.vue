<script setup lang="ts">
import { computed } from 'vue';
import { PackageOpen, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TotalesDeProvisiones from '../componentes/saldos-iniciales/TotalesDeProvisiones.vue';
import PanelDeLaCarga from '../componentes/saldos-iniciales/PanelDeLaCarga.vue';
import VentanaDeSaldoInicial from '../componentes/saldos-iniciales/VentanaDeSaldoInicial.vue';
import { corteDeLaCarga } from '../composables/saldos-iniciales/estado-de-la-carga';
import { detallesDeSaldo } from '../composables/saldos-iniciales/textos-de-saldos';
import { usarSaldosIniciales } from '../composables/saldos-iniciales/usar-saldos-iniciales';
import { usarVentanaDeSaldo } from '../composables/saldos-iniciales/usar-ventana-de-saldo';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.saldosIniciales;
const {
  saldos,
  totales,
  exportarTotales,
  visibles,
  cargando,
  recargar,
  busqueda,
  estado,
  carga,
  sePuedeCapturar,
  intercambio,
  eliminar,
} = usarSaldosIniciales();
const saldo = usarVentanaDeSaldo({
  recargar,
  conSaldo: () => new Set(saldos.value.map((cargado) => cargado.trabajadorId)),
  corte: () => corteDeLaCarga(carga.value),
});
/** Importar solo con la carga abierta; exportar siempre que haya permiso. El servidor valida igual. */
const permisosDeExcel = computed(() => ({
  exportar: 'planilla.saldos-iniciales.exportar',
  importar: sePuedeCapturar.value ? 'planilla.saldos-iniciales.importar' : undefined,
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
        v-permiso="'planilla.saldos-iniciales.crear'"
        :icono="Plus"
        @click="saldo.abrir()"
      >
        Cargar saldo inicial
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <template v-else>
      <PanelDeLaCarga :carga="carga" :estado="estado" :cantidad="saldos.length" />
      <TotalesDeProvisiones v-if="saldos.length" :totales="totales" @exportar="exportarTotales" />
      <EstadoVacio
        v-if="!saldos.length"
        :icono="PackageOpen"
        titulo="Todavía no hay saldos iniciales"
        descripcion="Si la empresa ya tenía personal al empezar, cargue lo que cada persona traía con «Cargar saldo inicial» o desde un Excel. Si todos empezaron con el sistema, no hace falta cargar nada."
      />
      <template v-else>
        <CampoTexto v-model="busqueda" etiqueta="Buscar" tipo="search" placeholder="Nombre o código de la persona" />
        <p v-if="!visibles.length" class="text-sm text-tierra-600 dark:text-tierra-300">
          Ninguna persona coincide con lo que escribió.
        </p>
        <ul class="grid gap-3 md:grid-cols-2">
          <li v-for="registro in visibles" :key="registro.id">
            <TarjetaDeRegistro
              :titulo="`${registro.trabajadorNombre} (${registro.trabajadorCodigo})`"
              :detalles="detallesDeSaldo(registro)"
              permiso="planilla.saldos-iniciales.editar"
              permiso-eliminar="planilla.saldos-iniciales.eliminar"
              :solo-lectura="!sePuedeCapturar"
              eliminable
              @editar="saldo.abrir(registro)"
              @eliminar="eliminar(registro)"
            />
          </li>
        </ul>
      </template>
    </template>

    <VentanaDeSaldoInicial
      v-model="saldo.edicion.value"
      :errores="saldo.errores.value"
      :enviando="saldo.enviando.value"
      :opciones-de-personas="saldo.opcionesDePersonas.value"
      @cerrar="saldo.cerrar"
      @guardar="saldo.guardar"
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
