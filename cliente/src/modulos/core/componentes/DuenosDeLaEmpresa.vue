<script setup lang="ts">
import { usarDuenosDeLaEmpresa } from '../composables/usar-duenos-de-la-empresa';
import { formatearFechaHora } from '../utilidades/formato';
import TarjetaBase from './TarjetaBase.vue';

/** Solo lectura: los nombra y retira soporte. */
const props = defineProps<{ empresaId: string }>();
const { duenos, seVen } = usarDuenosDeLaEmpresa(() => props.empresaId);
</script>

<template>
  <TarjetaBase v-if="seVen" class="space-y-2">
    <p class="font-semibold">Dueños o representantes legales</p>
    <p v-if="!duenos.length" class="text-sm">Ninguno nombrado. Pídalo a soporte.</p>
    <ul v-else class="text-sm">
      <li v-for="dueno in duenos" :key="dueno.id">
        {{ dueno.nombre }} ({{ dueno.usuario }}), desde {{ formatearFechaHora(dueno.designadoEn) }}
      </li>
    </ul>
    <p class="text-sm text-tierra-500">Se nombran y se retiran pidiéndolo a soporte.</p>
  </TarjetaBase>
</template>
