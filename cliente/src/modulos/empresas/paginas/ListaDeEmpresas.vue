<script setup lang="ts">
import { Building2, Plus } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeEmpresa from '../componentes/TarjetaDeEmpresa.vue';
import VentanaDeEmpresa from '../componentes/VentanaDeEmpresa.vue';
import { AYUDA_EMPRESAS, VACIOS_EMPRESAS } from '../ayuda';
import { propsDeVacio } from '@/modulos/core/ayuda/vacio-de-lista';
import { usarEmpresas } from '../composables/usar-empresas';
import { VENTANAS_EMPRESAS } from '../textos';

const PERMISOS_DE_INTERCAMBIO = { importar: 'empresas.importar', exportar: 'empresas.exportar' };
const sesion = usarSesion();
const { empresas, cargando, intercambio, edicion, enviando, errores, abrir, guardar, cargaInicial } = usarEmpresas();
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_EMPRESAS.empresas.titulo"
      :descripcion="VENTANAS_EMPRESAS.empresas.descripcion(sesion.empresa?.cuentaNombre ?? '')"
      :ayuda="AYUDA_EMPRESAS.empresas"
    >
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase v-permiso="'empresas.crear'" :icono="Plus" @click="abrir()">Nueva empresa</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!empresas.length"
      :icono="Building2"
      v-bind="propsDeVacio(VACIOS_EMPRESAS.empresas, sesion.puede('empresas.crear'))"
      @accion="abrir()"
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="empresa in empresas" :key="empresa.id">
        <TarjetaDeEmpresa :empresa="empresa" :en-uso="empresa.id === sesion.empresa?.id" />
      </li>
    </ul>

    <VentanaDeEmpresa
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :carga-inicial="cargaInicial"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar empresas"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
