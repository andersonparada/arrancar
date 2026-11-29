<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  ayudaDeSinRegistrar,
  destinoDeSinRegistrar,
  detallesDeAnulado,
  detallesDeDte,
  detallesDeMontos,
  detallesDeSinDte,
  tituloDelDte,
} from '../../composables/cuadre/detalles-del-cuadre';
import type { CuadreConLaSat } from '../../servicios/cuadre.api';
import { SECCIONES_DEL_CUADRE as textos, TEXTO_DE_RECTIFICAR } from '../../textos-del-cuadre';
import ListaDelCuadre from './ListaDelCuadre.vue';

defineProps<{ cuadre: CuadreConLaSat }>();

const PERMISO = 'libro-de-ventas.libro.ver';
const alDocumento = (documentoId: string) => ({ name: 'libro-de-ventas.documentos.ficha', params: { documentoId } });
</script>

<template>
  <div>
    <ListaDelCuadre
      v-bind="textos.sinRegistrar"
      :total="cuadre.sinRegistrar.total"
      :mostradas="cuadre.sinRegistrar.filas.length"
    >
      <li v-for="dte in cuadre.sinRegistrar.filas" :key="dte.id">
        <TarjetaDeRegistro
          :titulo="tituloDelDte(dte)"
          :detalles="detallesDeDte(dte)"
          :permiso="PERMISO"
          :destino="destinoDeSinRegistrar(dte)"
          solo-lectura
        >
          <template #destacado>
            <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">{{ dte.nombreReceptor }}</p>
            <p class="mt-1 text-xs text-tierra-500">{{ ayudaDeSinRegistrar(dte) }}</p>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ListaDelCuadre>

    <ListaDelCuadre
      v-bind="textos.anuladosEnLaSat"
      :total="cuadre.anuladosEnLaSat.total"
      :mostradas="cuadre.anuladosEnLaSat.filas.length"
    >
      <li v-for="dte in cuadre.anuladosEnLaSat.filas" :key="dte.id">
        <TarjetaDeRegistro
          :titulo="tituloDelDte(dte)"
          :detalles="detallesDeAnulado(dte)"
          :permiso="PERMISO"
          :destino="alDocumento(dte.documentoId)"
        >
          <template #destacado>
            <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">{{ dte.nombreReceptor }}</p>
            <InsigniaBase v-if="dte.rectificar" tono="rojo" class="mt-1.5">{{ TEXTO_DE_RECTIFICAR }}</InsigniaBase>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ListaDelCuadre>

    <ListaDelCuadre
      v-bind="textos.montosDistintos"
      :total="cuadre.montosDistintos.total"
      :mostradas="cuadre.montosDistintos.filas.length"
    >
      <li v-for="dte in cuadre.montosDistintos.filas" :key="dte.id">
        <TarjetaDeRegistro
          :titulo="tituloDelDte(dte)"
          :detalles="detallesDeMontos(dte)"
          :permiso="PERMISO"
          :destino="alDocumento(dte.documentoId)"
        />
      </li>
    </ListaDelCuadre>

    <ListaDelCuadre v-bind="textos.sinDte" :total="cuadre.sinDte.total" :mostradas="cuadre.sinDte.filas.length">
      <li v-for="documento in cuadre.sinDte.filas" :key="documento.id">
        <TarjetaDeRegistro
          :titulo="tituloDelDte(documento)"
          :detalles="detallesDeSinDte(documento)"
          :permiso="PERMISO"
          :destino="alDocumento(documento.id)"
        >
          <template #destacado>
            <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">{{ documento.nombreReceptor }}</p>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ListaDelCuadre>
  </div>
</template>
