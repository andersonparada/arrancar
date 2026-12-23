<script setup lang="ts">
import { Scissors, Undo2 } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeDivision, otroCicloDe, tituloDeDivision } from '../../composables/divisiones/detalles-de-division';
import type { usarDivisiones } from '../../composables/divisiones/usar-divisiones';
import { usarAjustesDeSuperficie } from '../../composables/superficie/usar-ajustes-de-superficie';

/**
 * La pestaña Divisiones del ciclo: de dónde salió y en qué se dividió, con lo que pasó al otro ciclo y, a quien puede,
 * «Deshacer» mientras la división siga vigente. Cada tarjeta lleva al otro ciclo.
 */
const props = defineProps<{ divisiones: ReturnType<typeof usarDivisiones>; cicloId: string }>();
const { mostrar } = usarAjustesDeSuperficie();
const { deshacer } = props.divisiones;
</script>

<template>
  <p v-if="divisiones.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!divisiones.divisiones.value.length"
    :icono="Scissors"
    titulo="Este ciclo no se ha dividido"
    descripcion="Cuando una parte del ciclo cambia de destino (por ejemplo, elote y grano), use «Dividir» para pasarla a un ciclo nuevo con su parte del costo."
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="division in divisiones.divisiones.value" :key="division.id">
      <TarjetaDeRegistro
        :titulo="tituloDeDivision(division)"
        :detalles="detallesDeDivision(division, mostrar)"
        permiso="cultivos.ciclos.dividir"
        :insignia="division.estado === 'anulada' ? 'Deshecha' : undefined"
        sin-editar
      >
        <template #acciones-extra>
          <RouterLink
            :to="{ name: 'cultivos.ciclos.ficha', params: { cicloId: otroCicloDe(division, cicloId).id } }"
            class="rounded-lg px-2 py-1 text-sm font-medium text-campo-800 underline hover:bg-campo-50 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300 dark:hover:bg-campo-900/30"
          >
            Ver {{ otroCicloDe(division, cicloId).papel.toLowerCase() }} {{ otroCicloDe(division, cicloId).codigo }}
          </RouterLink>
          <span v-if="division.estado === 'vigente'" v-permiso="'cultivos.ciclos.dividir'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Undo2" @click="deshacer.abrir(division)">Deshacer</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
