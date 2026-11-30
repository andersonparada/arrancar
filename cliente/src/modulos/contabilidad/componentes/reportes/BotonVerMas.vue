<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/** «Ver más (n restantes)» de un reporte por páginas. En papel solo sale el aviso de que el impreso está incompleto. */
defineProps<{ faltan: number; cargando: boolean; unidad: string }>();
defineEmits<{ click: [] }>();
</script>

<template>
  <div v-if="faltan > 0">
    <div class="mt-4 flex justify-center print:hidden">
      <BotonBase variante="secundario" :cargando="cargando" @click="$emit('click')">
        Ver más ({{ faltan }} {{ unidad }} restantes)
      </BotonBase>
    </div>
    <p class="mt-3 hidden text-sm font-medium print:block">
      Impreso incompleto: faltan {{ faltan }} {{ unidad }}. Pulse «Ver más» hasta traerlas todas antes de imprimir.
    </p>
  </div>
</template>
