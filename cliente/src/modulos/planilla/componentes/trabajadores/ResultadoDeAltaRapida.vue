<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { TrabajadorDeAltaRapida } from '../../servicios/trabajadores.api';

/** Lo que quedó del lote: cada persona con su código y los avisos que conviene mirar (posible duplicado, datos por completar). */
defineProps<{ altas: TrabajadorDeAltaRapida[] }>();
defineEmits<{ otroLote: []; irALaLista: [] }>();
</script>

<template>
  <TarjetaBase>
    <div class="flex items-center gap-2">
      <CircleCheck class="size-6 text-campo-700 dark:text-campo-400" aria-hidden="true" />
      <h2 class="text-base font-semibold">
        {{ altas.length === 1 ? 'Se dio de alta a 1 persona' : `Se dio de alta a ${altas.length} personas` }}
      </h2>
    </div>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Abra la ficha de cada una para completar lo que falte. Las marcadas «Posible duplicado» tienen el mismo nombre,
      sexo y municipio que alguien que ya trabaja aquí: revise que no sea la misma persona.
    </p>
    <ul class="mt-3 divide-y divide-tierra-100 dark:divide-tierra-700" aria-label="Personas dadas de alta">
      <li v-for="alta in altas" :key="alta.trabajadorId" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <RouterLink
          :to="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: alta.trabajadorId } }"
          class="min-w-0 font-medium hover:underline"
        >
          {{ alta.nombre }}
          <span class="text-xs font-normal text-tierra-600 dark:text-tierra-300">{{ alta.codigo }}</span>
        </RouterLink>
        <span class="flex flex-wrap gap-1">
          <InsigniaBase v-if="alta.posibleDuplicado" tono="rojo">Posible duplicado</InsigniaBase>
          <InsigniaBase v-if="alta.datosIncompletos" tono="trigo">Datos incompletos</InsigniaBase>
        </span>
      </li>
    </ul>
    <div class="mt-4 flex flex-wrap justify-end gap-2">
      <BotonBase variante="secundario" @click="$emit('otroLote')">Dar de alta a otro grupo</BotonBase>
      <BotonBase @click="$emit('irALaLista')">Ir a trabajadores</BotonBase>
    </div>
  </TarjetaBase>
</template>
