<script setup lang="ts">
import { FilePlus2, Scale } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { estadoDeLaRechazada, tituloDeLaRechazada } from '../../composables/notas-de-venta/nota-rechazada';
import { usarNotasRechazadas } from '../../composables/notas-de-venta/usar-notas-rechazadas';
import VentanaDeSegundaPersona from '../VentanaDeSegundaPersona.vue';
import VentanaDeDecision from './VentanaDeDecision.vue';

/** Las notas de la venta que la SAT rechazó después de certificadas y qué falta hacer con cada una. */
const props = defineProps<{ ventaId: string; cajaId: string; alCambiar: () => Promise<void> }>();
const { datos, emitirOtra, emitiendo, decision } = usarNotasRechazadas(
  { id: props.ventaId, cajaId: props.cajaId },
  () => props.alCambiar(),
);
</script>

<template>
  <TarjetaBase v-if="datos.length" class="space-y-3 print:hidden">
    <h2 class="font-semibold">Notas que la SAT rechazó</h2>
    <ul class="space-y-3">
      <li v-for="nota in datos" :key="nota.id" class="space-y-1 text-sm">
        <p class="font-medium break-words">{{ tituloDeLaRechazada(nota) }}</p>
        <p role="status" class="break-words">{{ estadoDeLaRechazada(nota) }}</p>
        <p v-if="nota.errorDeLaNueva" class="break-words text-red-700 dark:text-red-400">
          La última no se emitió: {{ nota.errorDeLaNueva }}
        </p>
        <ul v-if="nota.avisos.length" class="list-disc pl-5 text-amber-800 dark:text-amber-300">
          <li v-for="aviso in nota.avisos" :key="aviso" class="break-words">{{ aviso }}</li>
        </ul>
        <div class="flex flex-wrap gap-2">
          <BotonBase
            v-if="nota.decisiones.length"
            variante="secundario"
            pequeno
            :icono="Scale"
            :aria-label="`Decidir sobre la nota ${nota.documento}`"
            @click="decision.elegida.value = nota"
          >
            Decidir
          </BotonBase>
          <BotonBase
            v-if="nota.puedeEmitirOtra"
            variante="secundario"
            pequeno
            :icono="FilePlus2"
            :cargando="emitiendo"
            :aria-label="`Emitir otra nota en lugar de ${nota.documento}`"
            @click="emitirOtra(nota)"
          >
            Emitir otra nota
          </BotonBase>
        </div>
      </li>
    </ul>
    <VentanaDeDecision
      :nota="decision.elegida.value"
      :enviando="decision.enviando.value"
      :errores="decision.errores.value"
      @decidir="decision.decidir"
      @cerrar="decision.elegida.value = null"
    />
    <VentanaDeSegundaPersona :autorizacion="decision.autorizacion" />
  </TarjetaBase>
</template>
