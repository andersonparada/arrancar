<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeEstablecimiento from '../componentes/establecimientos/VentanaDeEstablecimiento.vue';
import { usarCatalogos } from '../composables/catalogos/usar-catalogos';
import { detallesDeEstablecimiento } from '../composables/establecimientos/detalles-de-establecimiento';
import { usarEstablecimientos } from '../composables/establecimientos/usar-establecimientos';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.establecimientos;
// Son pocos y no se importan: solo se exportan.
const PERMISOS_DE_INTERCAMBIO = { exportar: 'ganaderia.establecimientos.exportar' };
const { registros, cargando, intercambio, eliminar, edicion, enviando, errores, abrir, guardar } =
  usarEstablecimientos();
const { fincas, terceros } = usarCatalogos(['ganaderia.establecimientos.crear', 'ganaderia.establecimientos.editar']);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio :permisos="PERMISOS_DE_INTERCAMBIO" @exportar="intercambio.exportar" />
      <BotonBase v-permiso="'ganaderia.establecimientos.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay establecimientos"
      descripcion="Registre el CUE, la tenencia y las especies de cada finca donde cría ganado."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.localidadNombre"
          :detalles="detallesDeEstablecimiento(registro)"
          permiso="ganaderia.establecimientos.editar"
          eliminable
          permiso-eliminar="ganaderia.establecimientos.eliminar"
          @eliminar="eliminar(registro)"
          @editar="abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeEstablecimiento
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :fincas="fincas"
      :terceros="terceros"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </div>
</template>
