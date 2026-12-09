<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeDatosDeInsumo from '../componentes/datos-de-insumos/VentanaDeDatosDeInsumo.vue';
import { detallesDeDatosDeInsumo } from '../composables/datos-de-insumos/detalles-de-datos-de-insumo';
import { usarDatosDeInsumos } from '../composables/datos-de-insumos/usar-datos-de-insumos';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.datosDeInsumos;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cultivos.datos-de-insumos.importar',
  exportar: 'cultivos.datos-de-insumos.exportar',
};
const {
  registros,
  cargando,
  intercambio,
  articulos,
  sinPermisoDeArticulos,
  edicion,
  enviando,
  errores,
  abrir,
  guardar,
} = usarDatosDeInsumos();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cultivos.datos-de-insumos.editar'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay datos de insumos"
      descripcion="Registre los días de carencia y de reingreso de sus agroquímicos para que el sistema los tome en cuenta al aplicarlos."
    >
      <BotonBase v-permiso="'cultivos.datos-de-insumos.editar'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.articuloId">
        <TarjetaDeRegistro
          :titulo="registro.articuloNombre"
          :detalles="detallesDeDatosDeInsumo(registro)"
          permiso="cultivos.datos-de-insumos.editar"
          @editar="abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeDatosDeInsumo
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :articulos="articulos"
      :sin-permiso-de-articulos="sinPermisoDeArticulos"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar datos de insumos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
