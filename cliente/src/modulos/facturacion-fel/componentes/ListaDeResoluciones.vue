<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { situacionDe, TEXTOS_DE_CLASE } from '../composables/edicion-del-emisor';
import type { Resolucion } from '../servicios/emisor.api';

defineProps<{ resoluciones: Resolucion[] }>();
const emit = defineEmits<{ cerrar: [resolucion: Resolucion] }>();
const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
</script>

<template>
  <p v-if="!resoluciones.length" class="text-sm text-tierra-500">
    Sin resoluciones. Regístrelas solo si la SAT le autorizó pago directo o exención del ISR.
  </p>
  <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
    <li v-for="resolucion in resoluciones" :key="resolucion.id">
      <TarjetaBase class="flex h-full flex-col gap-2">
        <p class="font-semibold break-words">{{ TEXTOS_DE_CLASE[resolucion.clase] }} · {{ resolucion.numero }}</p>
        <p class="text-sm text-tierra-500">
          {{ situacionDe(resolucion, hoy) }}: desde el {{ formatearFecha(resolucion.vigenteDesde) }}
          <template v-if="resolucion.vigenteHasta">al {{ formatearFecha(resolucion.vigenteHasta) }}</template>
        </p>
        <div v-if="!resolucion.vigenteHasta" v-permiso="'facturacion-fel.datos-del-emisor.editar'" class="text-right">
          <BotonBase variante="fantasma" pequeno @click="emit('cerrar', resolucion)">Cerrar</BotonBase>
        </div>
      </TarjetaBase>
    </li>
  </ul>
</template>
