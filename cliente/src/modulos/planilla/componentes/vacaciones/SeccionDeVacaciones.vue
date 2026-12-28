<script setup lang="ts">
import { Plus, Printer, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarVacacionesDeLaPersona } from '../../composables/vacaciones/usar-vacaciones-de-la-persona';
import VentanaDelGoce from './VentanaDelGoce.vue';
import VentanaDePasosParaAnular from './VentanaDePasosParaAnular.vue';

/** Las vacaciones de la persona en su ficha. Se ve con `planilla.novedades.ver`. */
const props = defineProps<{ trabajadorId: string; nombre: string; puedeRegistrar: boolean }>();
const { goces, cargando, ventana, anular, bloqueo, cerrarBloqueo } = usarVacacionesDeLaPersona(props.trabajadorId);
const { constancia } = ventana;
</script>

<template>
  <section class="space-y-3" aria-label="Vacaciones">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-semibold">Vacaciones</h2>
      <BotonBase
        v-if="puedeRegistrar"
        v-permiso="'planilla.novedades.crear'"
        variante="secundario"
        :icono="Plus"
        @click="ventana.abrir(trabajadorId)"
      >
        Registrar vacaciones
      </BotonBase>
    </div>
    <p v-if="cargando && !goces.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="!goces.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Sin vacaciones registradas. Regístrelas antes de que salga, para pagárselas y que firme la constancia.
    </p>
    <ul
      v-else
      class="divide-y divide-tierra-100 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li v-for="goce in goces" :key="goce.id" class="flex flex-wrap items-center gap-2 p-3 text-sm">
        <span class="min-w-0 flex-1">
          <span class="block font-medium">{{ goce.fechas }}</span>
          <span class="block text-tierra-600 dark:text-tierra-300">{{ goce.detalle }}</span>
        </span>
        <BotonBase
          variante="secundario"
          pequeno
          :icono="Printer"
          :deshabilitado="constancia.imprimiendo.value"
          :aria-label="`Constancia de las vacaciones del ${goce.fechas}`"
          @click="constancia.imprimir(goce.id)"
        >
          Constancia
        </BotonBase>
        <BotonBase
          v-permiso="'planilla.novedades.crear'"
          variante="fantasma"
          pequeno
          :icono="X"
          :aria-label="`Anular las vacaciones del ${goce.fechas}`"
          @click="anular(goce)"
        />
      </li>
    </ul>
    <VentanaDelGoce :ventana="ventana" :nombre="nombre" />
    <VentanaDePasosParaAnular :bloqueo="bloqueo" @cerrar="cerrarBloqueo" />
  </section>
</template>
