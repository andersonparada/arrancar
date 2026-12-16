<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  AYUDA_DE_LA_CASILLA_POR_ESCRITO,
  exigeConstanciaEscrita,
  opcionesDeOtraCausa,
  TEXTO_DE_LA_CASILLA_POR_ESCRITO,
} from '../../composables/trabajadores/causas-de-fin';
import type { CausaDeFin } from '../../servicios/trabajadores.api';

/**
 * Las personas que no terminan con la causa del lote: renuncia, mutuo acuerdo u otra causa elegida por persona, y las que
 * el servidor dijo que no pueden terminar por fin de plazo u obra (contrato indefinido, o antes de la fecha pactada).
 * La renuncia y el mutuo acuerdo piden confirmar que constan por escrito y firmados. Ninguna se terminó todavía.
 */
const props = defineProps<{
  personas: { id: string; nombre: string }[];
  causas: Record<string, CausaDeFin>;
  constancias: Record<string, true>;
  causaDelLote: CausaDeFin;
  /** Quienes el servidor rechazó por fin de plazo u obra: se les dice por qué. */
  rechazadas?: string[];
  errorDeConstancias?: string;
}>();
const emit = defineEmits<{
  causa: [id: string, causa: CausaDeFin | null];
  constancia: [id: string, consta: boolean];
  quitar: [id: string];
}>();
const opciones = computed(() => opcionesDeOtraCausa(props.causaDelLote));
</script>

<template>
  <section
    class="space-y-3 rounded-2xl bg-trigo-300/30 p-4 dark:bg-trigo-500/10"
    aria-labelledby="titulo-otra-causa"
    role="group"
  >
    <h2 id="titulo-otra-causa" class="flex items-center gap-2 text-base font-semibold">
      <TriangleAlert class="size-5 shrink-0 text-amber-600" aria-hidden="true" />
      Personas con otra causa
    </h2>
    <p class="text-sm">
      Elija la causa de cada una o quítela del lote. A quien su contrato no permite terminar por fin de plazo
      (indefinido, o antes de la fecha pactada) hay que darle otra causa. No se terminó la relación de nadie.
    </p>
    <ul class="space-y-4">
      <li v-for="persona in personas" :key="persona.id" class="space-y-2">
        <div class="flex flex-wrap items-end gap-3">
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
        </div>
        <p v-if="rechazadas?.includes(persona.id)" class="text-sm text-red-700 dark:text-red-400" role="alert">
          El servidor no aceptó «fin de plazo u obra» para {{ persona.nombre }}: su contrato es indefinido o la fecha de
          fin es anterior a la pactada. Revise el contrato o elija la causa que corresponda (por ejemplo, despido
          injustificado).
        </p>
        <CampoInterruptor
          v-if="exigeConstanciaEscrita(causas[persona.id])"
          :model-value="constancias[persona.id] === true"
          :etiqueta="`${TEXTO_DE_LA_CASILLA_POR_ESCRITO} (${persona.nombre})`"
          :descripcion="AYUDA_DE_LA_CASILLA_POR_ESCRITO"
          @update:model-value="(consta) => emit('constancia', persona.id, consta)"
        />
      </li>
    </ul>
    <p v-if="errorDeConstancias" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ errorDeConstancias }}
    </p>
  </section>
</template>
