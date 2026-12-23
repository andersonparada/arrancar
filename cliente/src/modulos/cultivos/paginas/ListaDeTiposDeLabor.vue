<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import BotonesDeLaboresSugeridas from '../componentes/tipos-de-labor/BotonesDeLaboresSugeridas.vue';
import VentanaDeLaboresSugeridas from '../componentes/tipos-de-labor/VentanaDeLaboresSugeridas.vue';
import VentanaDeTipoDeLabor from '../componentes/tipos-de-labor/VentanaDeTipoDeLabor.vue';
import { detallesDeTipoDeLabor } from '../composables/tipos-de-labor/detalles-de-tipo-de-labor';
import { usarLaboresSugeridas } from '../composables/tipos-de-labor/usar-labores-sugeridas';
import { usarTiposDeLabor } from '../composables/tipos-de-labor/usar-tipos-de-labor';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.tiposDeLabor;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cultivos.tipos-de-labor.importar',
  exportar: 'cultivos.tipos-de-labor.exportar',
};
const { registros, cargando, cargar, intercambio, referencias, edicion, enviando, errores, abrir, guardar, eliminar } =
  usarTiposDeLabor();
const sugeridas = usarLaboresSugeridas(cargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cultivos.tipos-de-labor.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <BotonesDeLaboresSugeridas
      v-permiso="'cultivos.tipos-de-labor.crear'"
      :listas="sugeridas.listas.value"
      @elegir="sugeridas.abrir"
    />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay tipos de labor"
      descripcion="Cada tipo de labor carga su costo a un rubro. Registre primero los rubros."
    >
      <BotonBase v-permiso="'cultivos.tipos-de-labor.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeTipoDeLabor(registro)"
          permiso="cultivos.tipos-de-labor.editar"
          :inactivo="!registro.activo"
          permiso-eliminar="cultivos.tipos-de-labor.eliminar"
          eliminable
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>

    <VentanaDeTipoDeLabor
      v-model="edicion"
      :referencias="referencias"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeLaboresSugeridas
      v-model="sugeridas.seleccion.value"
      :puede-editar="sugeridas.puedeEditar.value"
      :enviando="sugeridas.enviando.value"
      @cerrar="sugeridas.cerrar"
      @agregar="sugeridas.agregar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar tipos de labor"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
