<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { ExistenciasDelMostrador, MenuDelMostrador } from '../servicios/mostrador.api';
import AvisoDeExistencias from './AvisoDeExistencias.vue';

/** Lo del día antes de vender: de qué bodega sale y qué menú se está mirando. */
defineProps<{
  cajaId: string | null;
  existencias: ExistenciasDelMostrador | null;
  falloDeExistencias: boolean;
  menus: MenuDelMostrador[];
  falloDelMenu: boolean;
}>();
const menuElegido = defineModel<string | null>('menu', { required: true });
defineEmits<{ reintentarExistencias: []; reintentarMenu: [] }>();

const clase = (activo: boolean) =>
  activo
    ? 'bg-campo-700 text-white dark:bg-campo-600'
    : 'bg-white text-tierra-800 ring-1 ring-tierra-200 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700';
</script>

<template>
  <AvisoDeExistencias
    :caja-id="cajaId"
    :existencias="existencias"
    :fallo="falloDeExistencias"
    @reintentar="$emit('reintentarExistencias')"
  />
  <div
    v-if="falloDelMenu"
    role="alert"
    class="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 print:hidden dark:bg-amber-950 dark:text-amber-100"
  >
    <p class="min-w-0 flex-1">No se pudo leer el menú del día: se cobraría el precio normal de cada producto.</p>
    <BotonBase variante="secundario" pequeno @click="$emit('reintentarMenu')">Intentar de nuevo</BotonBase>
  </div>
  <div v-else-if="menus.length > 0" role="group" aria-label="Menú del día" class="flex flex-wrap gap-2 print:hidden">
    <button
      type="button"
      class="min-h-10 rounded-full px-4 text-sm font-medium"
      :class="clase(menuElegido === null)"
      :aria-pressed="menuElegido === null"
      @click="menuElegido = null"
    >
      Todos los productos
    </button>
    <button
      v-for="menu in menus"
      :key="menu.id"
      type="button"
      class="min-h-10 rounded-full px-4 text-sm font-medium"
      :class="clase(menuElegido === menu.id)"
      :aria-pressed="menuElegido === menu.id"
      @click="menuElegido = menu.id"
    >
      Menú: {{ menu.nombre }}
    </button>
  </div>
</template>
