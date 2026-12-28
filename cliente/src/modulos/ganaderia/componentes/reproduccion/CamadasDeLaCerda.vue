<script setup lang="ts">
import { computed } from 'vue';
import { Ban, Milk, Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { camadasDeLaCerda, detalleDeCamada, textoDelDestete } from '../../composables/reproduccion/detalles-de-camada';
import type { DesteteDeCamada } from '../../servicios/camadas.api';
import type { Parto, ReproduccionDeLaHembra } from '../../servicios/reproduccion.api';

/** Los partos de la cerda, cada uno con su destete: anotarlo tarde, o anular lo anotado por error. */
const props = defineProps<{ reproduccion: ReproduccionDeLaHembra }>();
const emit = defineEmits<{
  destetar: [parto: Parto];
  anularDestete: [destete: DesteteDeCamada];
  anularParto: [parto: Parto];
}>();
const camadas = computed(() => camadasDeLaCerda(props.reproduccion));
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">Partos y destetes</h2>
    <p v-if="!camadas.length" class="text-sm text-tierra-600 dark:text-tierra-300">Sin partos todavía.</p>
    <ul v-else class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="{ parto, destete, porDestetar } in camadas" :key="parto.id" class="space-y-2 py-2 text-sm">
        <p class="font-medium">
          {{ formatearFecha(parto.fecha) }}
          <InsigniaBase v-if="parto.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
        </p>
        <p class="text-tierra-600 dark:text-tierra-300">{{ detalleDeCamada(parto) }}</p>
        <p v-if="parto.estado === 'vigente' && textoDelDestete(destete, parto.criasVivas)">
          {{ textoDelDestete(destete, parto.criasVivas) }}
        </p>
        <div v-if="parto.estado === 'vigente'" class="flex flex-wrap gap-2">
          <BotonBase
            v-if="porDestetar"
            v-permiso="'ganaderia.reproduccion.crear'"
            :icono="Milk"
            pequeno
            class="min-h-11"
            @click="emit('destetar', parto)"
          >
            Destetar
          </BotonBase>
          <BotonBase
            v-if="destete"
            v-permiso="'ganaderia.reproduccion.anular'"
            variante="fantasma"
            :icono="Undo2"
            pequeno
            class="min-h-11"
            @click="emit('anularDestete', destete)"
          >
            Anular destete
          </BotonBase>
          <BotonBase
            v-permiso="'ganaderia.reproduccion.anular'"
            variante="fantasma"
            :icono="Ban"
            pequeno
            class="min-h-11"
            :aria-label="`Anular el parto del ${formatearFecha(parto.fecha)}`"
            @click="emit('anularParto', parto)"
          >
            Anular parto
          </BotonBase>
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
