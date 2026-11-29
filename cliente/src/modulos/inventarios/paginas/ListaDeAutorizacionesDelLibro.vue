<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeAutorizacionDelLibro from '../componentes/autorizaciones-del-libro/VentanaDeAutorizacionDelLibro.vue';
import { detallesDeAutorizacionDelLibro } from '../composables/autorizaciones-del-libro/detalles-de-autorizacion-del-libro';
import { usarEliminacionDeAutorizacionDelLibro } from '../composables/autorizaciones-del-libro/usar-eliminacion-de-autorizacion-del-libro';
import { usarAutorizacionesDelLibro } from '../composables/autorizaciones-del-libro/usar-autorizaciones-del-libro';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.autorizacionesDelLibro;
const { registros, cargando, cargar, edicion, enviando, errores, abrir, guardar } = usarAutorizacionesDelLibro();
const { eliminar } = usarEliminacionDeAutorizacionDelLibro(cargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'inventarios.autorizaciones-del-libro.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="Todavía no hay autorizaciones del libro" />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.numeroDeAutorizacion)"
          :detalles="detallesDeAutorizacionDelLibro(registro)"
          permiso="inventarios.autorizaciones-del-libro.editar"
          eliminable
          permiso-eliminar="inventarios.autorizaciones-del-libro.eliminar"
          @eliminar="eliminar(registro)"
          @editar="abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeAutorizacionDelLibro
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </div>
</template>
