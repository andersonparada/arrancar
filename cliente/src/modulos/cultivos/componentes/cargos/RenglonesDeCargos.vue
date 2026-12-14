<script setup lang="ts">
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { cuantosNoSePueden, type DecisionDeCargo } from '../../composables/cargos/edicion-de-cargos';
import type { PropuestaDeCargos } from '../../servicios/cargos-de-depreciacion.api';
import RenglonDeCargo from './RenglonDeCargo.vue';

/** Los activos de la localidad con su depreciación del mes, para marcar los que se cargan. */
defineProps<{ propuesta: PropuestaDeCargos; rubros: OpcionDeRegistro[]; ciclos: OpcionDeRegistro[] }>();
const decisiones = defineModel<Record<string, DecisionDeCargo>>({ required: true });
</script>

<template>
  <section class="space-y-3" aria-label="Depreciación del mes">
    <p
      v-for="aviso in propuesta.avisos"
      :key="aviso.codigo"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="note"
    >
      {{ aviso.mensaje }}
    </p>
    <ul v-if="propuesta.renglones.length" class="space-y-2">
      <template v-for="renglon in propuesta.renglones" :key="renglon.activoFijoId">
        <RenglonDeCargo
          v-if="decisiones[renglon.activoFijoId]"
          v-model="decisiones[renglon.activoFijoId]!"
          :renglon="renglon"
          :rubros="rubros"
          :ciclos="ciclos"
        />
      </template>
    </ul>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
      Esta localidad no tiene activos con depreciación. Se registran y se cierran en Activos fijos.
    </p>
    <p v-if="cuantosNoSePueden(propuesta)" class="text-xs text-tierra-500">
      {{ cuantosNoSePueden(propuesta) }} activo(s) no se pueden cargar todavía; cada uno dice por qué.
    </p>
    <p class="text-xs text-tierra-500">
      Para repartir una maquinaria entre varios destinos, cargue una parte (escriba el monto) y repita con el resto y
      otro destino. Las plantaciones se cargan completas.
    </p>
  </section>
</template>
