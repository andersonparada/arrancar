<script setup lang="ts">
import { CalendarCheck, Plus, SearchX } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltrosDeJornadas from '../componentes/jornadas/FiltrosDeJornadas.vue';
import TarjetaDeJornada from '../componentes/jornadas/TarjetaDeJornada.vue';
import { usarJornadas } from '../composables/jornadas/usar-jornadas';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.jornadas;
const router = useRouter();
const { registros, visibles, filtros, cuadrillas, cargando, sinRepartir } = usarJornadas();
const anotar = () => router.push({ name: 'planilla.jornadas.nueva' });
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'planilla.jornadas-de-cuadrilla.crear'" :icono="Plus" @click="anotar">
        {{ ventana.nueva }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="CalendarCheck"
      titulo="Todavía no hay jornadas"
      descripcion="Una jornada es lo que hizo una cuadrilla en un día: cuántas personas y cuántas unidades. Anótela con «Anotar jornada»; las cuadrillas se crean antes en Administración."
    />
    <template v-else>
      <p class="text-sm" role="status">
        {{ sinRepartir ? `Jornadas sin repartir: ${sinRepartir}.` : 'No queda ninguna jornada sin repartir.' }}
      </p>
      <FiltrosDeJornadas v-model="filtros" :cuadrillas="cuadrillas" />
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        titulo="Ninguna jornada coincide"
        descripcion="Cambie los filtros. Las repartidas se muestran las del último mes."
      />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="jornada in visibles" :key="jornada.id"><TarjetaDeJornada :jornada="jornada" /></li>
      </ul>
    </template>
  </div>
</template>
