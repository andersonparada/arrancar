<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { OPCIONES_DE_OTRA_CAUSA } from '../../composables/trabajadores/edicion-de-temporada';
import { opcionesPorTexto } from '../../composables/trabajadores/opciones-de-trabajador';
import type { CausaDeFin } from '../../servicios/trabajadores.api';

/**
 * A estas personas no les corresponde «fin del plazo o de la obra»: contrato indefinido, o terminan antes de la fecha
 * pactada (sería terminar sin justa causa). Se les pone la causa que sea o se quitan del lote; ninguna se terminó todavía.
 */
defineProps<{
  personas: { id: string; nombre: string }[];
  causas: Record<string, CausaDeFin>;
}>();
const emit = defineEmits<{ causa: [id: string, causa: CausaDeFin | null]; quitar: [id: string] }>();
const opciones = opcionesPorTexto(OPCIONES_DE_OTRA_CAUSA);
</script>

<template>
  <section
    class="space-y-3 rounded-2xl bg-trigo-300/30 p-4 dark:bg-trigo-500/10"
    aria-labelledby="titulo-no-calzan"
    role="alert"
  >
    <h2 id="titulo-no-calzan" class="flex items-center gap-2 text-base font-semibold">
      <TriangleAlert class="size-5 shrink-0 text-amber-600" aria-hidden="true" />
      No pueden terminar por fin de plazo
    </h2>
    <p class="text-sm">
      Su contrato es indefinido o termina antes de la fecha pactada. Elija otra causa para cada una o quítela del lote;
      no se terminó la relación de nadie.
    </p>
    <ul class="space-y-3">
      <li v-for="persona in personas" :key="persona.id" class="flex flex-wrap items-end gap-3">
        <span class="min-w-40 flex-1 font-medium">{{ persona.nombre }}</span>
        <div class="min-w-48 flex-1">
          <CampoSelector
            :model-value="causas[persona.id] ?? null"
            :etiqueta="`Causa de ${persona.nombre}`"
            :opciones="opciones"
            texto-vacio="Elija la causa"
            @update:model-value="(causa) => emit('causa', persona.id, causa ?? null)"
          />
        </div>
        <BotonBase variante="secundario" pequeno @click="emit('quitar', persona.id)">Quitar del lote</BotonBase>
      </li>
    </ul>
  </section>
</template>
