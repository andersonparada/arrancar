<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { CircleCheck, TriangleAlert } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { AvisoDeJornada } from '../../servicios/jornadas.api';

/** Lo que quedó guardado, lo que conviene revisar y qué hacer ahora (los botones, en el `slot`). */
defineProps<{ titulo: string; avisos: AvisoDeJornada[] }>();
const encabezado = ref<HTMLElement | null>(null);
onMounted(() => encabezado.value?.focus());
</script>

<template>
  <TarjetaBase>
    <h2 ref="encabezado" tabindex="-1" class="flex items-center gap-2 text-lg font-semibold outline-none">
      <CircleCheck class="size-5 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
      {{ titulo }}
    </h2>
    <ul v-if="avisos.length" class="mt-3 space-y-2">
      <li
        v-for="aviso in avisos"
        :key="aviso.codigo"
        class="flex gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
      >
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          {{ aviso.mensaje }}
          <span v-if="aviso.personas?.length" class="block font-medium">{{ aviso.personas.join(', ') }}</span>
        </span>
      </li>
    </ul>
    <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
      <slot />
    </div>
  </TarjetaBase>
</template>
