<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeDestino from '../componentes/destinos/VentanaDeDestino.vue';
import { hayDestinoDeSiloOForrajeInactivo } from '../composables/destinos/destinos-de-corte';
import { detallesDeDestino } from '../composables/destinos/detalles-de-destino';
import { usarDestinos } from '../composables/destinos/usar-destinos';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.destinos;
const PERMISOS_DE_INTERCAMBIO = { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' };
const { registros, cargando, intercambio, edicion, enviando, errores, abrir, guardar, eliminar } = usarDestinos();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cultivos.cultivos.crear'" :icono="Plus" @click="abrir()">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <p
      v-if="hayDestinoDeSiloOForrajeInactivo(registros)"
      v-permiso="'cultivos.cultivos.editar'"
      class="mb-4 text-sm text-tierra-600 dark:text-tierra-300"
    >
      ¿Corta para silo o forraje? Active ese destino: ábralo con «Editar» y encienda «Activo».
    </p>
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay destinos"
      descripcion="Un destino dice para qué se produce (venta, semilla, consumo propio). Se agregan los comunes al abrir esta pantalla por primera vez."
    >
      <BotonBase v-permiso="'cultivos.cultivos.crear'" :icono="Plus" @click="abrir()">{{ ventana.nuevo }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeDestino(registro)"
          permiso="cultivos.cultivos.editar"
          :inactivo="!registro.activo"
          permiso-eliminar="cultivos.cultivos.eliminar"
          eliminable
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>

    <VentanaDeDestino
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar destinos"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
