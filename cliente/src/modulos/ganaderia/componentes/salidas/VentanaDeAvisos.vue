<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { AvisoDeSalida } from '../../servicios/compras.api';

/**
 * Lo que el servidor avisó al registrar (la factura especial, la guía que falta, el IVA por faltante, el soporte): se
 * muestra aparte y hay que cerrarlo, porque un aviso fiscal no puede perderse en un mensaje que desaparece solo.
 */
defineProps<{ abierta: boolean; titulo: string; avisos: AvisoDeSalida[] }>();
const emit = defineEmits<{ continuar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" @cerrar="emit('continuar')">
    <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">Quedó registrado. Tenga en cuenta lo siguiente:</p>
    <ul class="space-y-2">
      <li
        v-for="aviso in avisos"
        :key="aviso.codigo + aviso.mensaje"
        class="rounded-xl bg-trigo-300/30 p-3 text-sm text-tierra-900 dark:bg-trigo-500/15 dark:text-tierra-100"
      >
        {{ aviso.mensaje }}
      </li>
    </ul>
    <template #pie>
      <BotonBase @click="emit('continuar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
