<script setup lang="ts">
import { computed } from 'vue';
import {
  detalleDeLaborNueva,
  impedimentoDe,
  repartirLabores,
} from '../../composables/tipos-de-labor/seleccion-de-labores';
import type { ListaDeLabores } from '../../servicios/tipos-de-labor.api';
import OpcionDeLaborSugerida from './OpcionDeLaborSugerida.vue';

/** Las labores de un cultivo: las nuevas, las que pueden recibir unidad y las que ya están. */
const props = defineProps<{ lista: ListaDeLabores; puedeEditar: boolean }>();
const marcadas = defineModel<string[]>({ required: true });
const partes = computed(() => repartirLabores(props.lista, props.puedeEditar));
const faltaRubro = computed(() => partes.value.nuevas.some((labor) => !labor.rubroId));
</script>

<template>
  <div class="space-y-4">
    <fieldset v-if="partes.nuevas.length">
      <legend class="text-sm font-semibold">Labores nuevas</legend>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Se crean sin precio. Después puede cambiar cualquiera con «Editar».
      </p>
      <OpcionDeLaborSugerida
        v-for="labor in partes.nuevas"
        :key="labor.nombre"
        v-model="marcadas"
        :valor="labor.nombre"
        :titulo="labor.nombre"
        :detalle="detalleDeLaborNueva(labor)"
        :impedimento="impedimentoDe(labor)"
      />
      <RouterLink
        v-if="faltaRubro"
        to="/cultivos/rubros"
        class="text-sm font-medium text-campo-800 underline dark:text-campo-300"
      >
        Ir a Rubros
      </RouterLink>
    </fieldset>
    <fieldset v-if="partes.sinUnidad.length">
      <legend class="text-sm font-semibold">Ya las tiene: ponerles la unidad</legend>
      <p class="text-sm text-amber-800 dark:text-amber-300">
        La unidad queda en la labor y vale para todos los cultivos que la usen.
      </p>
      <OpcionDeLaborSugerida
        v-for="labor in partes.sinUnidad"
        :key="labor.nombre"
        v-model="marcadas"
        :valor="labor.nombre"
        :titulo="labor.nombre"
        :detalle="`Ponerle la unidad: ${labor.unidadSugerida}`"
      />
    </fieldset>
    <p v-if="!partes.nuevas.length && !partes.sinUnidad.length" class="text-sm font-medium">
      Ya tiene todas las labores de esta lista.
    </p>
    <p v-if="partes.yaEstan.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Ya en su catálogo, no se cambian: {{ partes.yaEstan.map((labor) => labor.nombre).join(', ') }}.
    </p>
  </div>
</template>
