<script setup lang="ts">
import { Copy, Plus, UtensilsCrossed } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeMenu from '../componentes/menus/VentanaDeMenu.vue';
import { detallesDeMenu, edicionCerrada, edicionDeMenu, menuNuevo } from '../composables/menus/edicion-de-menu';
import { usarMenus } from '../composables/menus/usar-menus';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.menus;
const menus = usarMenus();
const { fecha, datos, cargando, fallo, cargar, edicion, enviando, errores, copiando, productos } = menus;
const abrirNuevo = () => (edicion.value = menuNuevo(fecha.value));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <span v-permiso="'cuentas-por-cobrar.menus.crear'" class="contents">
        <BotonBase variante="secundario" :icono="Copy" :cargando="copiando" @click="menus.copiar">
          Copiar el de ayer
        </BotonBase>
        <BotonBase :icono="Plus" @click="abrirNuevo">{{ ventana.nuevo }}</BotonBase>
      </span>
    </EncabezadoPagina>
    <div class="max-w-xs">
      <CampoTexto v-model="fecha" etiqueta="Fecha" tipo="date" />
    </div>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <div v-else-if="fallo" class="flex items-center gap-3" role="alert">
      <p class="text-sm">No se pudieron leer los menús.</p>
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </div>
    <EstadoVacio
      v-else-if="datos.length === 0"
      :icono="UtensilsCrossed"
      titulo="No hay menú para esta fecha"
      descripcion="Cree uno o copie el de ayer. Sin menú, el mostrador cobra el precio de cada producto."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="menu in datos" :key="menu.id">
        <TarjetaDeRegistro
          :titulo="menu.nombre"
          :detalles="detallesDeMenu(menu)"
          permiso="cuentas-por-cobrar.menus.editar"
          permiso-eliminar="cuentas-por-cobrar.menus.eliminar"
          eliminable
          :inactivo="!menu.activo"
          @editar="edicion = edicionDeMenu(menu)"
          @eliminar="menus.eliminar(menu)"
        />
      </li>
    </ul>
    <VentanaDeMenu
      v-model="edicion"
      :productos="productos"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion = edicionCerrada()"
      @guardar="menus.guardar"
    />
  </div>
</template>
