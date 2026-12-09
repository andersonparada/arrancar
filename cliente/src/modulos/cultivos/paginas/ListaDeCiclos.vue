<script setup lang="ts">
import { Plus, Sprout } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDeCiclo } from '../composables/ciclos/detalles-de-ciclo';
import { OPCIONES_DE_ESTADO_DE_CICLO } from '../composables/ciclos/edicion-de-ciclo';
import { usarCiclos } from '../composables/ciclos/usar-ciclos';
import { opcionesDeFiltroDeEstado } from '../composables/siembra/opciones-de-siembra';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import FiltrosDeSiembras from '../componentes/siembra/FiltrosDeSiembras.vue';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.ciclos;
const PERMISOS_DE_INTERCAMBIO = { importar: 'cultivos.ciclos.importar', exportar: 'cultivos.ciclos.exportar' };
const ESTADOS = opcionesDeFiltroDeEstado(OPCIONES_DE_ESTADO_DE_CICLO);
const { registros, cargando, filtros, hayFiltros, opcionesDeLocalidad, limpiar, intercambio } = usarCiclos();
const { mostrar } = usarAjustesDeSuperficie();
const router = useRouter();
const nuevo = () => router.push({ name: 'cultivos.ciclos.nuevo' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cultivos.ciclos.crear'" :icono="Plus" @click="nuevo">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeSiembras
      v-model:localidad-id="filtros.localidadId"
      v-model:estado="filtros.estado"
      :localidades="opcionesDeLocalidad"
      :estados="ESTADOS"
      :hay-filtros="hayFiltros"
      etiqueta="Filtrar ciclos"
      @limpiar="limpiar"
    />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Sprout"
      :titulo="hayFiltros ? 'Ningún ciclo con esos filtros' : 'Todavía no hay ciclos'"
      :descripcion="
        hayFiltros
          ? 'Quite los filtros para ver todos.'
          : 'Un ciclo es una siembra con sus parcelas, sus fechas y su presupuesto. Regístrelo antes de sembrar para llevar sus costos desde el principio.'
      "
    >
      <BotonBase v-if="!hayFiltros" v-permiso="'cultivos.ciclos.crear'" :icono="Plus" @click="nuevo">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="`${registro.codigo} · ${registro.nombre}`"
          :detalles="resumenDeCiclo(registro, mostrar)"
          permiso="cultivos.ciclos.editar"
          :inactivo="registro.estado === 'anulado'"
          :insignia="OPCIONES_DE_ESTADO_DE_CICLO[registro.estado]"
          :destino="{ name: 'cultivos.ciclos.ficha', params: { cicloId: registro.id } }"
        />
      </li>
    </ul>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar ciclos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
