<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { Caminata } from '../../composables/dibujos/caminata';
import { lados } from '../../composables/dibujos/figura';

/** Las esquinas marcadas, con su nombre opcional y el largo del lado que llega a cada una. */
const props = defineProps<{ caminata: Caminata }>();
const emit = defineEmits<{ nombrar: [indice: number, nombre: string]; deshacer: [] }>();

/** El largo del lado que llega a la esquina `i`; a la primera llega el que cierra. */
function lado(i: number): string {
  const { esquinas, cerrada, cierre } = props.caminata;
  const llegada = esquinas[i]!;
  const salida = i === 0 ? (cerrada ? esquinas.at(-1) : undefined) : esquinas[i - 1];
  if (!salida) return '';
  const tramo = i === 0 ? cierre : llegada.tramo;
  const orilla = [salida.posicion, ...(tramo?.puntos ?? []), llegada.posicion];
  const largo = lados(orilla, false).reduce((suma, parte) => suma + parte, 0);
  return `${tramo ? 'Lado curvo' : 'Lado'} desde la anterior: ${Math.round(largo)} m.`;
}
</script>

<template>
  <section v-if="caminata.esquinas.length" class="space-y-2" aria-labelledby="titulo-de-esquinas">
    <div class="flex items-center justify-between gap-2">
      <h2 id="titulo-de-esquinas" class="text-lg font-semibold">Esquinas ({{ caminata.esquinas.length }})</h2>
      <BotonBase variante="secundario" pequeno :icono="Undo2" @click="emit('deshacer')">
        {{ caminata.cerrada ? 'Abrir la figura' : 'Deshacer la última' }}
      </BotonBase>
    </div>
    <ol class="space-y-2">
      <li v-for="(esquina, i) in caminata.esquinas" :key="i" class="space-y-1">
        <CampoTexto
          :model-value="esquina.nombre"
          :etiqueta="`Esquina ${i + 1}: nombre (opcional)`"
          :longitud-maxima="40"
          @update:model-value="emit('nombrar', i, String($event))"
        />
        <p class="text-xs text-tierra-600 dark:text-tierra-300">
          {{ lado(i) }} Precisión ±{{ Math.round(esquina.precisionM) }} m.
        </p>
      </li>
    </ol>
  </section>
</template>
