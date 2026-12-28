<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeInstalacion from '../componentes/instalaciones/VentanaDeInstalacion.vue';
import { detallesDeInstalacion } from '../composables/instalaciones/detalles-de-instalacion';
import { pasaDeLaCapacidad } from '../composables/instalaciones/ocupacion';
import { usarInstalaciones } from '../composables/instalaciones/usar-instalaciones';
import { AYUDA_GANADERIA, VACIOS_GANADERIA } from '../ayuda';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.instalaciones;
const sesion = usarSesion();
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'ganaderia.instalaciones.importar',
  exportar: 'ganaderia.instalaciones.exportar',
};
const lista = usarInstalaciones();
const { registros, cargando, intercambio, fincas, eliminar, edicion, enviando, errores, abrir, guardar } = lista;
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_GANADERIA.instalaciones"
    >
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'ganaderia.instalaciones.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      v-bind="propsDeVacio(VACIOS_GANADERIA.instalaciones, sesion.puede('ganaderia.instalaciones.crear'))"
      @accion="abrir()"
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDeInstalacion(registro)"
          permiso="ganaderia.instalaciones.editar"
          eliminable
          permiso-eliminar="ganaderia.instalaciones.eliminar"
          :insignia="pasaDeLaCapacidad(registro) ? 'Pasa de su capacidad' : undefined"
          :inactivo="!registro.activo"
          @eliminar="eliminar(registro)"
          @editar="abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeInstalacion
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :fincas="fincas"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar instalaciones"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
