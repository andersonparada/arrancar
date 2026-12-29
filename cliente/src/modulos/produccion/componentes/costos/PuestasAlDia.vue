<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { textoDelCambio, tituloDeLoteConCostos } from '../../composables/costos/costos-por-poner-al-dia';
import type { PuestaAlDiaHecha } from '../../servicios/costos.api';

/** Lo ya puesto al día, de lo más reciente a lo más antiguo. */
defineProps<{ puestas: PuestaAlDiaHecha[]; puedeActualizar: boolean }>();
const emit = defineEmits<{ deshacer: [puesta: PuestaAlDiaHecha] }>();
</script>

<template>
  <section v-if="puestas.length" class="space-y-3" aria-labelledby="puestas">
    <h2 id="puestas" class="font-semibold">Ya puestos al día</h2>
    <ul class="space-y-2">
      <li v-for="puesta in puestas" :key="puesta.id">
        <TarjetaBase class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="font-medium break-words">{{ tituloDeLoteConCostos(puesta) }}</p>
            <p class="text-sm tabular-nums">{{ formatearFecha(puesta.fecha) }} · {{ textoDelCambio(puesta.monto) }}</p>
          </div>
          <InsigniaBase v-if="puesta.estado === 'anulada'" tono="rojo">Deshecha</InsigniaBase>
          <BotonBase
            v-else-if="puedeActualizar"
            variante="fantasma"
            pequeno
            :icono="Undo2"
            :aria-label="`Deshacer la puesta al día de ${tituloDeLoteConCostos(puesta)}`"
            @click="emit('deshacer', puesta)"
          >
            Deshacer
          </BotonBase>
        </TarjetaBase>
      </li>
    </ul>
  </section>
</template>
