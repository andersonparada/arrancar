<script setup lang="ts">
import { ClipboardList, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import FiltrosDeConteos from '../componentes/conteos/FiltrosDeConteos.vue';
import VentanaDeNuevoConteo from '../componentes/conteos/VentanaDeNuevoConteo.vue';
import {
  detallesDeLaTarjetaDeConteo,
  ETIQUETAS_DE_ESTADO_DE_CONTEO,
  tituloDeConteo,
} from '../composables/conteos/detalles-de-conteo';
import { usarListaDeConteos } from '../composables/conteos/usar-lista-de-conteos';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.conteos;
const { filtros, conteos, cargando, referencias, apertura, hayFiltros, limpiar } = usarListaDeConteos();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'inventarios.conteos.crear'" :icono="Plus" @click="apertura.abrir">
        Abrir inventario físico
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeConteos
      v-model="filtros"
      :opciones-de-bodegas="referencias.opcionesDeBodegas.value"
      :con-bodegas="referencias.hayBodegas"
    />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!conteos.length"
      :icono="ClipboardList"
      :titulo="hayFiltros ? 'Ningún inventario físico coincide con los filtros' : 'Todavía no hay inventarios físicos'"
      :descripcion="
        hayFiltros
          ? 'Pruebe con otro estado o bodega.'
          : 'Abra uno para contar lo que hay en una bodega y compararlo con lo que dice el sistema.'
      "
    >
      <BotonBase v-if="hayFiltros" variante="secundario" @click="limpiar">Quitar filtros</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="conteo in conteos" :key="conteo.id">
        <TarjetaDeRegistro
          :titulo="tituloDeConteo(conteo)"
          :detalles="detallesDeLaTarjetaDeConteo(conteo)"
          permiso="inventarios.conteos.ver"
          solo-lectura
          :insignia="ETIQUETAS_DE_ESTADO_DE_CONTEO[conteo.estado]"
          :destino="{ name: 'inventarios.conteos.conteo', params: { conteoId: conteo.id } }"
        />
      </li>
    </ul>

    <VentanaDeNuevoConteo
      v-model="apertura.edicion.value"
      :opciones-de-bodegas="apertura.opcionesDeBodegas.value"
      :opciones-de-categorias="referencias.opcionesDeCategorias.value"
      :enviando="apertura.enviando.value"
      :errores="apertura.errores.value"
      @cerrar="apertura.edicion.value.abierta = false"
      @guardar="apertura.guardar"
    />
  </div>
</template>
