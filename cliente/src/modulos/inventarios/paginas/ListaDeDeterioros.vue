<script setup lang="ts">
import { Plus, TrendingDown } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import FiltrosDeDeterioros from '../componentes/deterioros/FiltrosDeDeterioros.vue';
import VentanaDeDeterioro from '../componentes/deterioros/VentanaDeDeterioro.vue';
import { detallesDeLaTarjetaDeDeterioro, tituloDeDeterioro } from '../composables/deterioros/detalles-de-deterioro';
import { usarAnulacionDeDeterioro } from '../composables/deterioros/usar-anulacion-de-deterioro';
import { usarListaDeDeterioros, usarArticulosParaDeterioro } from '../composables/deterioros/usar-lista-de-deterioros';
import { usarRegistroDeDeterioro } from '../composables/deterioros/usar-registro-de-deterioro';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.deterioros;
const { filtros, deterioros, cargando, recargar, hayFiltros, limpiar } = usarListaDeDeterioros();
const referencias = usarArticulosParaDeterioro();
const registro = usarRegistroDeDeterioro(recargar);
const anulacion = usarAnulacionDeDeterioro(recargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'inventarios.deterioros.crear'" :icono="Plus" @click="registro.abrir">Registrar</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeDeterioros
      v-model="filtros"
      :opciones-de-articulos="referencias.opcionesParaFiltrar.value"
      :con-articulos="referencias.verArticulos"
    />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!deterioros.length"
      :icono="TrendingDown"
      :titulo="hayFiltros ? 'Ningún deterioro coincide con los filtros' : 'Todavía no hay deterioros'"
      :descripcion="
        hayFiltros
          ? 'Pruebe con otras fechas, estado o artículo.'
          : 'Al cerrar un mes, registre aquí lo que un artículo valga menos de lo que costó.'
      "
    >
      <BotonBase v-if="hayFiltros" variante="secundario" @click="limpiar">Quitar filtros</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="deterioro in deterioros" :key="deterioro.id">
        <TarjetaDeRegistro
          :titulo="tituloDeDeterioro(deterioro)"
          :detalles="detallesDeLaTarjetaDeDeterioro(deterioro)"
          permiso="inventarios.deterioros.anular"
          sin-editar
          :insignia="deterioro.estado === 'anulado' ? 'Anulado' : undefined"
        >
          <template v-if="deterioro.estado === 'vigente'" #acciones-extra>
            <span v-permiso="'inventarios.deterioros.anular'" class="contents">
              <BotonBase variante="fantasma" pequeno @click="anulacion.anular(deterioro)">Anular</BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>

    <VentanaDeDeterioro
      v-model="registro.edicion.value"
      :opciones-de-articulos="referencias.opcionesParaElegir.value"
      :existencia-actual="registro.existenciaActual.value"
      :errores="registro.errores.value"
      :enviando="registro.enviando.value"
      @cerrar="registro.edicion.value.abierta = false"
      @guardar="registro.guardar"
    />
    <VentanaDeMotivo
      v-model="anulacion.edicion.value"
      :titulo="anulacion.elegido.value ? `Anular ${tituloDeDeterioro(anulacion.elegido.value)}` : 'Anular'"
      resumen="Se anulará este registro y la estimación vigente del artículo volverá a lo que era antes. No cambia el kardex. Solo se puede en un mes abierto y si no hay registros posteriores del artículo."
      texto-del-boton="Anular"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @cerrar="anulacion.edicion.value.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
