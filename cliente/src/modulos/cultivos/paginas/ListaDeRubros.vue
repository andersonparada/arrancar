<script setup lang="ts">
import { Inbox, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeRubro from '../componentes/rubros/VentanaDeRubro.vue';
import { detallesDeRubro } from '../composables/rubros/detalles-de-rubro';
import { usarRubros } from '../composables/rubros/usar-rubros';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.rubros;
const PERMISOS_DE_INTERCAMBIO = { importar: 'cultivos.rubros.importar', exportar: 'cultivos.rubros.exportar' };
const { registros, cargando, intercambio, edicion, enviando, errores, abrir, guardar, eliminar } = usarRubros();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'cultivos.rubros.crear'" :icono="Plus" @click="abrir()">{{ ventana.nuevo }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay rubros"
      descripcion="Los rubros agrupan los costos de un ciclo (preparación, siembra, fertilización…)."
    >
      <BotonBase v-permiso="'cultivos.rubros.crear'" :icono="Plus" @click="abrir()">{{ ventana.nuevo }}</BotonBase>
    </EstadoVacio>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.nombre)"
          :detalles="detallesDeRubro(registro)"
          permiso="cultivos.rubros.editar"
          :inactivo="!registro.activo"
          permiso-eliminar="cultivos.rubros.eliminar"
          eliminable
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>

    <VentanaDeRubro
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar rubros"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
