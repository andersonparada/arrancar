<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_ASUNTO } from '../../composables/orden/edicion-de-informe';
import type { FaltaInformar } from '../../servicios/retenciones.tipos';

/** Lo que el juzgado todavía no sabe. */
defineProps<{ pendientes: FaltaInformar[] }>();
const emit = defineEmits<{ informar: [pendiente: FaltaInformar] }>();
const motivos = ({ motivos }: FaltaInformar): string => motivos.map((m) => NOMBRES_DE_ASUNTO[m]).join(', ');
</script>

<template>
  <TarjetaBase>
    <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
      <li v-for="pendiente in pendientes" :key="pendiente.lineaId" class="space-y-1 py-2">
        <p class="wrap-break-word">
          {{ pendiente.referencia ?? 'Orden' }} · {{ pendiente.trabajador.nombre }}, del
          {{ formatearFecha(pendiente.periodoDesde) }} al {{ formatearFecha(pendiente.periodoHasta) }}
        </p>
        <p class="flex flex-wrap items-center gap-2">
          {{ motivos(pendiente) }}
          <InsigniaBase v-if="pendiente.urgente" tono="rojo">Urgente</InsigniaBase>
          <InsigniaBase v-if="pendiente.vencido" tono="trigo">Vencido</InsigniaBase>
        </p>
        <span v-permiso="'planilla.descuentos.crear'" class="contents">
          <BotonBase variante="secundario" @click="emit('informar', pendiente)">Anotar informe</BotonBase>
        </span>
      </li>
    </ul>
    <p v-if="!pendientes.length" class="text-sm">No falta informar nada.</p>
  </TarjetaBase>
</template>
