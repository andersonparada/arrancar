<script setup lang="ts">
import { Plus, Trees } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { OPCIONES_DE_ESTADO_DE_PLANTACION } from '../composables/plantaciones/edicion-de-plantacion';
import { resumenDePlantacion } from '../composables/plantaciones/detalles-de-plantacion';
import { usarPlantaciones } from '../composables/plantaciones/usar-plantaciones';
import { opcionesDeFiltroDeEstado } from '../composables/siembra/opciones-de-siembra';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import FiltrosDeSiembras from '../componentes/siembra/FiltrosDeSiembras.vue';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.plantaciones;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cultivos.plantaciones.importar',
  exportar: 'cultivos.plantaciones.exportar',
};
const ESTADOS = opcionesDeFiltroDeEstado(OPCIONES_DE_ESTADO_DE_PLANTACION);
const { registros, cargando, filtros, hayFiltros, opcionesDeLocalidad, limpiar, intercambio } = usarPlantaciones();
const { mostrar } = usarAjustesDeSuperficie();
const router = useRouter();
const nueva = () => router.push({ name: 'cultivos.plantaciones.nueva' });
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cultivos.plantaciones.crear'" :icono="Plus" @click="nueva">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <FiltrosDeSiembras
      v-model:localidad-id="filtros.localidadId"
      v-model:estado="filtros.estado"
      :localidades="opcionesDeLocalidad"
      :estados="ESTADOS"
      :hay-filtros="hayFiltros"
      etiqueta="Filtrar plantaciones"
      @limpiar="limpiar"
    />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Trees"
      :titulo="hayFiltros ? 'Ninguna plantación con esos filtros' : 'Todavía no hay plantaciones'"
      :descripcion="
        hayFiltros
          ? 'Quite los filtros para ver todas.'
          : 'Registre sus plantas que duran años (café, aguacate). Al registrarlas se abre su ciclo de formación. Para siembras de una cosecha, use Ciclos.'
      "
    >
      <BotonBase v-if="!hayFiltros" v-permiso="'cultivos.plantaciones.crear'" :icono="Plus" @click="nueva">{{
        ventana.nuevo
      }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.codigo"
          :detalles="resumenDePlantacion(registro, mostrar)"
          permiso="cultivos.plantaciones.editar"
          :insignia="OPCIONES_DE_ESTADO_DE_PLANTACION[registro.estado]"
          :destino="{ name: 'cultivos.plantaciones.ficha', params: { plantacionId: registro.id } }"
        />
      </li>
    </ul>

    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar plantaciones"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
