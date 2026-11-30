<script setup lang="ts">
import { BookOpenCheck, Plus, TriangleAlert } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltrosDePartidas from '../componentes/FiltrosDePartidas.vue';
import TarjetaDePartida from '../componentes/TarjetaDePartida.vue';
import { faltanPorTraer, filtrosPuestos } from '../composables/filtros-de-partidas';
import { usarListaDePartidas } from '../composables/usar-lista-de-partidas';
import { VENTANAS_CONTABILIDAD } from '../textos';

const router = useRouter();
const l = usarListaDePartidas();
const nueva = (): unknown => router.push({ name: 'contabilidad.partidas.nueva' });
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CONTABILIDAD.partidas.titulo"
      :descripcion="VENTANAS_CONTABILIDAD.partidas.descripcion"
    >
      <BotonBase v-permiso="'contabilidad.partidas.crear'" :icono="Plus" @click="nueva">
        {{ VENTANAS_CONTABILIDAD.partidas.nueva }}
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDePartidas v-model="l.filtros" @quitar="l.quitarFiltros" />

    <EstadoVacio
      v-if="!l.cargando.value && l.fallo.value"
      :icono="TriangleAlert"
      titulo="No se pudieron traer las partidas"
      descripcion="Revise su conexión e intente de nuevo. No se perdió nada."
    >
      <BotonBase @click="l.recargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!l.cargando.value && l.partidas.value.length === 0"
      :icono="BookOpenCheck"
      :titulo="filtrosPuestos(l.filtros) ? 'Sin resultados' : 'Todavía no hay partidas'"
      :descripcion="
        filtrosPuestos(l.filtros)
          ? 'Ninguna partida coincide con los filtros. Pruebe con otro rango de fechas o quite los filtros.'
          : 'Escriba la primera partida; los demás módulos agregan las suyas solos al contabilizar.'
      "
    />
    <template v-else>
      <p class="mb-2 text-sm text-tierra-600 dark:text-tierra-300" role="status" aria-live="polite">
        {{ l.total.value }} {{ l.total.value === 1 ? 'partida' : 'partidas' }}
      </p>
      <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="partida in l.partidas.value" :key="partida.id"><TarjetaDePartida :partida="partida" /></li>
      </ul>
      <div v-if="faltanPorTraer(l.partidas.value.length, l.total.value)" class="mt-4 flex justify-center">
        <BotonBase variante="secundario" :cargando="l.cargando.value" @click="l.verMas">
          Ver más ({{ faltanPorTraer(l.partidas.value.length, l.total.value) }} restantes)
        </BotonBase>
      </div>
    </template>
  </div>
</template>
