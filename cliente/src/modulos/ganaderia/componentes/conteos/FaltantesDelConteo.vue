<script setup lang="ts">
import { PackageX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { rotuloDeFaltante } from '../../composables/conteos/textos-de-conteos';
import type { FaltanteDelConteo } from '../../servicios/conteos.api';

/** Los animales que el sistema tenía ese día y no se vieron por arete; cada uno se puede dar de baja como faltante. */
defineProps<{ faltantes: FaltanteDelConteo[] }>();
const emit = defineEmits<{ darDeBaja: [animal: FaltanteDelConteo] }>();
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">Animales que no se vieron ({{ faltantes.length }})</h2>
    <p v-if="!faltantes.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Se vieron todos los animales que el sistema tenía en la finca ese día.
    </p>
    <template v-else>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Búsquelos antes de darlos de baja. Si de verdad faltan, dé de baja cada uno como extravío o robo: la baja lleva
        la fecha del conteo.
      </p>
      <ul class="max-h-96 divide-y divide-tierra-200 overflow-y-auto dark:divide-tierra-700">
        <li
          v-for="animal in faltantes"
          :key="animal.animalId"
          class="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <div class="min-w-0">
            <p class="font-medium">{{ rotuloDeFaltante(animal) }}</p>
            <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ nombreDeCategoria(animal.categoria) }}</p>
          </div>
          <BotonBase
            v-permiso="'ganaderia.bajas.crear'"
            variante="secundario"
            :icono="PackageX"
            class="min-h-11"
            @click="emit('darDeBaja', animal)"
          >
            Dar de baja
          </BotonBase>
        </li>
      </ul>
    </template>
  </TarjetaBase>
</template>
