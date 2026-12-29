<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, Info } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { enlacesDeHallazgo } from '../../composables/arreglos-del-anio';
import type { Faltante } from '../../servicios/ejercicios.api';
import type { Hallazgo } from '../../servicios/periodos.api';
import ListaDeHallazgosDeCierre from '../ListaDeHallazgosDeCierre.vue';
import AyudaDeFacturaTardia from './AyudaDeFacturaTardia.vue';
import EnlacesDeArreglo from './EnlacesDeArreglo.vue';
import ListaDeFaltantes from './ListaDeFaltantes.vue';

/** Primera parte: lo que impide cerrar (con dónde se arregla) y lo que conviene mirar. */
defineProps<{
  ejercicio: number;
  faltantes: Faltante[];
  hallazgos: Hallazgo[];
  /** Falso si el servidor no muestra los avisos (sin ver reportes): no se puede afirmar que esté listo. */
  veAvisos: boolean;
}>();
const sesion = usarSesion();
const empresa = computed(() => ({
  id: sesion.empresa?.id ?? '',
  registraDatosFiscales: sesion.moduloActivo('libro-de-compras'),
}));
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="text-lg font-semibold">1. Lo que falta antes de cerrar</h2>
    <ListaDeFaltantes v-if="faltantes.length" :faltantes="faltantes" :ejercicio="ejercicio" />
    <p v-else-if="veAvisos" class="flex items-center gap-2 text-sm text-campo-800 dark:text-campo-300">
      <CircleCheck class="size-4" aria-hidden="true" /> No falta nada: el año está listo para cerrar.
    </p>
    <p v-else class="flex gap-2 text-sm">
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      Los meses, la apertura y los enlaces no tienen pendientes. Falta revisar los avisos del año, que no se muestran
      sin el permiso de ver los reportes contables.
    </p>
    <ListaDeHallazgosDeCierre v-if="hallazgos.length" :hallazgos="hallazgos">
      <template #extra="{ hallazgo }">
        <EnlacesDeArreglo :enlaces="enlacesDeHallazgo(hallazgo.codigo, ejercicio, empresa)" />
        <AyudaDeFacturaTardia v-if="hallazgo.codigo === 'registrado_en_el_anio_siguiente'" :ejercicio="ejercicio" />
      </template>
    </ListaDeHallazgosDeCierre>
  </TarjetaBase>
</template>
