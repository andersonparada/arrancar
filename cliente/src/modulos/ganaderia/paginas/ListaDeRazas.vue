<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeRaza from '../componentes/razas/VentanaDeRaza.vue';
import { detallesDeRaza } from '../composables/razas/detalles-de-raza';
import { usarRazas } from '../composables/razas/usar-razas';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.razas;
const PERMISOS_DE_INTERCAMBIO = { importar: 'ganaderia.razas.importar', exportar: 'ganaderia.razas.exportar' };
const { registros, cargando, intercambio, eliminar, edicion, enviando, errores, abrir, guardar } = usarRazas();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'ganaderia.razas.crear'" :icono="Plus" @click="abrir()">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="Todavía no hay razas" />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeRaza(registro)"
          permiso="ganaderia.razas.editar"
          eliminable
          permiso-eliminar="ganaderia.razas.eliminar"
          :inactivo="!registro.activo"
          @eliminar="eliminar(registro)"
          @editar="abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeRaza
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar razas"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
