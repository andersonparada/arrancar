<script setup lang="ts">
import { Inbox, Plus, SearchX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import ExistenciaEnProductos from '../componentes/productos/ExistenciaEnProductos.vue';
import FiltroDeProductos from '../componentes/productos/FiltroDeProductos.vue';
import { controlaExistencias } from '../composables/control-de-existencias';
import { detallesDeProducto } from '../composables/productos/detalles-de-producto';
import { conNombresDeReceta } from '../composables/productos/nombres-de-producto';
import { ayudaSinProductos, tiposParaFiltrar } from '../composables/productos/opciones-de-producto';
import { usarListaDeProductos } from '../composables/productos/usar-lista-de-productos';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.productos;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cuentas-por-cobrar.productos.importar',
  exportar: 'cuentas-por-cobrar.productos.exportar',
};
const router = useRouter();
const sesion = usarSesion();
const conReceta = sesion.moduloActivo('produccion');
const { registros, visibles, cargando, cargar, filtro, hayFiltro, limpiarFiltro, verPorVincular, intercambio } =
  usarListaDeProductos();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'cuentas-por-cobrar.productos.crear'"
        :icono="Plus"
        @click="router.push({ name: 'cuentas-por-cobrar.productos.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay productos"
      :descripcion="ayudaSinProductos(controlaExistencias(sesion))"
    >
      <BotonBase
        v-permiso="'cuentas-por-cobrar.productos.crear'"
        :icono="Plus"
        @click="router.push({ name: 'cuentas-por-cobrar.productos.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EstadoVacio>
    <template v-else>
      <ExistenciaEnProductos :productos="registros" :recargar="cargar" @ver-por-vincular="verPorVincular" />
      <FiltroDeProductos
        v-model="filtro"
        :tipos="
          conNombresDeReceta(
            tiposParaFiltrar(
              controlaExistencias(sesion),
              registros.map((r) => r.tipo),
            ),
            conReceta,
          )
        "
      />
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        titulo="Ningún producto coincide"
        descripcion="Pruebe con otra palabra o quite los filtros."
      >
        <BotonBase v-if="hayFiltro" variante="secundario" @click="limpiarFiltro">Quitar filtros</BotonBase>
      </EstadoVacio>
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="registro in visibles" :key="registro.id">
          <TarjetaDeRegistro
            :titulo="String(registro.nombre)"
            :detalles="detallesDeProducto(registro, conReceta)"
            permiso="cuentas-por-cobrar.productos.editar"
            :inactivo="!registro.activo"
            :destino="{ name: 'cuentas-por-cobrar.productos.ficha', params: { productoId: registro.id } }"
          />
        </li>
      </ul>
    </template>
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar productos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
