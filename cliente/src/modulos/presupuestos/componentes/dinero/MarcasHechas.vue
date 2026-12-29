<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { MarcaHecha } from '../../servicios/dinero.api';

/** Lo que la persona marcó y sigue vigente; cada cosa se puede deshacer. */
defineProps<{ marcas: MarcaHecha[]; trabajando: boolean }>();
const emit = defineEmits<{ deshacer: [marca: MarcaHecha] }>();
const TEXTOS = { ya_se_hizo: 'Ya se hizo', mover: 'Movido', quitar: 'Quitado' };
</script>

<template>
  <details
    v-if="marcas.length"
    class="rounded-2xl bg-white p-4 text-sm ring-1 ring-tierra-200/70 print:hidden dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <summary class="cursor-pointer text-base font-semibold">Lo que usted marcó ({{ marcas.length }})</summary>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="marca in marcas" :key="marca.id" class="flex items-center gap-2 py-2">
        <span class="min-w-0 flex-1 wrap-break-word">
          {{ marca.rubro }} · {{ formatearMonto(marca.monto) }}
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">
            {{ TEXTOS[marca.accion] }} · de {{ formatearMes(marca.mesOrigen)
            }}<template v-if="marca.mesNuevo"> a {{ formatearMes(marca.mesNuevo) }}</template>
          </span>
        </span>
        <BotonBase
          v-permiso="'presupuestos.dinero.editar'"
          pequeno
          variante="secundario"
          :deshabilitado="trabajando"
          :aria-label="`Deshacer ${marca.rubro} de ${formatearMes(marca.mesOrigen)}`"
          @click="emit('deshacer', marca)"
        >
          Deshacer
        </BotonBase>
      </li>
    </ul>
  </details>
</template>
