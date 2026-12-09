<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeProductoSanitario from '../componentes/productos-sanitarios/VentanaDeProductoSanitario.vue';
import { usarCatalogos } from '../composables/catalogos/usar-catalogos';
import { detallesDeProductoSanitario } from '../composables/productos-sanitarios/detalles-de-producto-sanitario';
import { usarProductosSanitarios } from '../composables/productos-sanitarios/usar-productos-sanitarios';
import { VENTANAS_GANADERIA } from '../textos';

const ventana = VENTANAS_GANADERIA.productosSanitarios;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'ganaderia.productos-sanitarios.importar',
  exportar: 'ganaderia.productos-sanitarios.exportar',
};
const { registros, cargando, intercambio, eliminar, edicion, enviando, errores, abrir, guardar } =
  usarProductosSanitarios();
const { articulos } = usarCatalogos(['ganaderia.productos-sanitarios.crear', 'ganaderia.productos-sanitarios.editar']);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'ganaderia.productos-sanitarios.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="Todavía no hay productos sanitarios" />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeProductoSanitario(registro)"
          permiso="ganaderia.productos-sanitarios.editar"
          eliminable
          permiso-eliminar="ganaderia.productos-sanitarios.eliminar"
          :inactivo="!registro.activo"
          @eliminar="eliminar(registro)"
          @editar="abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeProductoSanitario
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :articulos="articulos"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar productos sanitarios"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
