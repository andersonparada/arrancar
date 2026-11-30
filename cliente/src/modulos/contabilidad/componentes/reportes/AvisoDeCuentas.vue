<script setup lang="ts">
import { Info } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** Cuando la lista de cuentas no se puede ofrecer: sin permiso se explica, y si falló se puede reintentar. */
defineProps<{ ver: boolean; fallo: boolean; obligatoria?: boolean }>();
defineEmits<{ reintentar: [] }>();
</script>

<template>
  <p
    v-if="!ver || fallo"
    class="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 sm:col-span-2 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800"
    role="status"
  >
    <Info class="size-4 shrink-0" aria-hidden="true" />
    <span v-if="!ver && obligatoria">
      Este reporte necesita una cuenta, pero su usuario no puede ver la nomenclatura. Pida al administrador el permiso
      «Ver cuentas» (contabilidad.cuentas.ver).
    </span>
    <span v-else-if="!ver">No puede elegir cuentas de la lista porque no tiene permiso para ver la nomenclatura.</span>
    <template v-else>
      <span>No se pudo traer la lista de cuentas.</span>
      <BotonBase variante="fantasma" pequeno @click="$emit('reintentar')">Reintentar</BotonBase>
    </template>
  </p>
</template>
