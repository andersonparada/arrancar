<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDeInmueble } from '../composables/inmuebles/detalles-de-inmueble';
import { usarListaDeInmuebles } from '../composables/inmuebles/usar-lista-de-inmuebles';
import { AYUDA_EMPRESAS, VACIOS_EMPRESAS } from '../ayuda';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { VENTANAS_EMPRESAS } from '../textos';

const ventana = VENTANAS_EMPRESAS.inmuebles;
const PERMISOS_DE_INTERCAMBIO = { importar: 'empresas.inmuebles.importar', exportar: 'empresas.inmuebles.exportar' };
const router = useRouter();
const sesion = usarSesion();
const irANuevo = () => router.push({ name: 'empresas.inmuebles.nuevo' });
const { registros, cargando, intercambio } = usarListaDeInmuebles();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_EMPRESAS.inmuebles">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'empresas.inmuebles.crear'" :icono="Plus" @click="irANuevo">
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      v-bind="propsDeVacio(VACIOS_EMPRESAS.inmuebles, sesion.puede('empresas.inmuebles.crear'))"
      @accion="irANuevo"
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="resumenDeInmueble(registro)"
          permiso="empresas.inmuebles.editar"
          :inactivo="!registro.activo"
          :destino="{ name: 'empresas.inmuebles.ficha', params: { inmuebleId: registro.id } }"
        />
      </li>
    </ul>
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar inmuebles"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
