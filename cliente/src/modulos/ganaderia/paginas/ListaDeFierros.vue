<script setup lang="ts">
import { Inbox, Paperclip, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeArchivosDeFierro from '../componentes/fierros/VentanaDeArchivosDeFierro.vue';
import VentanaDeFierro from '../componentes/fierros/VentanaDeFierro.vue';
import { detallesDeFierro } from '../composables/fierros/detalles-de-fierro';
import { direccionDelArchivoDeFierro } from '../composables/fierros/direccion-del-archivo';
import { usarFierros } from '../composables/fierros/usar-fierros';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.fierros;
const PERMISOS_DE_INTERCAMBIO = { importar: 'ganaderia.fierros.importar', exportar: 'ganaderia.fierros.exportar' };
const { registros, cargando, intercambio, eliminar, archivos, edicion, enviando, errores, abrir, guardar } =
  usarFierros();
const { fierro: conArchivos, enCurso } = archivos;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'ganaderia.fierros.crear'" :icono="Plus" @click="abrir()">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="Todavía no hay fierros" />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeFierro(registro)"
          permiso="ganaderia.fierros.editar"
          eliminable
          permiso-eliminar="ganaderia.fierros.eliminar"
          :inactivo="!registro.activo"
          @eliminar="eliminar(registro)"
          @editar="abrir(registro)"
        >
          <template v-if="registro.imagenArchivoId" #destacado>
            <img
              :src="direccionDelArchivoDeFierro(registro, 'imagen')"
              :alt="`Marca del fierro ${registro.nombre}`"
              loading="lazy"
              class="mt-1 h-16 w-24 rounded-md border border-tierra-200 bg-white object-contain dark:border-tierra-700"
            />
          </template>
          <template #acciones-extra>
            <BotonBase variante="fantasma" pequeno :icono="Paperclip" @click="archivos.abrir(registro)">
              Archivos
            </BotonBase>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeFierro
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeArchivosDeFierro
      :fierro="conArchivos"
      :en-curso="enCurso"
      @subir="archivos.subir"
      @quitar="archivos.quitar"
      @cerrar="archivos.cerrar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar fierros"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
