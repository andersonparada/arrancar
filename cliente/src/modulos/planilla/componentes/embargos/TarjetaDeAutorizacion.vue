<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  NOMBRES_DE_ESTADO_DE_AUTORIZACION,
  TITULOS_DE_AUTORIZACION,
  YA_NO_HAY_QUE_DEVOLVER,
} from '../../composables/embargos/textos-de-autorizaciones';
import type { Autorizacion } from '../../servicios/embargos.tipos';

/** Una solicitud en la bandeja: qué se pide, de quién es y quién lo pidió. */
defineProps<{ solicitud: Autorizacion }>();
const emit = defineEmits<{ ver: [] }>();
</script>

<template>
  <TarjetaBase class="flex h-full flex-col gap-2 text-sm">
    <div class="flex items-start justify-between gap-2">
      <p class="min-w-0 font-semibold wrap-break-word">{{ TITULOS_DE_AUTORIZACION[solicitud.tipo] }}</p>
      <InsigniaBase :tono="solicitud.estado === 'solicitada' ? 'trigo' : 'tierra'">
        {{ NOMBRES_DE_ESTADO_DE_AUTORIZACION[solicitud.estado] }}
      </InsigniaBase>
    </div>
    <p class="wrap-break-word">
      {{ solicitud.trabajadorNombre }} · expediente {{ solicitud.expediente ?? '—' }}
      <span v-if="solicitud.monto" class="font-semibold">· {{ formatearMonto(solicitud.monto) }}</span>
    </p>
    <p class="text-tierra-600 dark:text-tierra-300">
      Pidió {{ solicitud.solicitadaPorNombre }}, {{ formatearFechaHora(solicitud.solicitadaEn) }}
    </p>
    <p class="wrap-break-word">{{ solicitud.motivo }}</p>
    <p v-if="solicitud.sinDineroQueDevolver" class="text-amber-800 dark:text-amber-200">{{ YA_NO_HAY_QUE_DEVOLVER }}</p>
    <div class="mt-auto flex justify-end">
      <BotonBase variante="secundario" pequeno @click="emit('ver')">
        {{ solicitud.estado === 'solicitada' ? 'Revisar' : 'Ver' }}
        <span class="sr-only">: {{ TITULOS_DE_AUTORIZACION[solicitud.tipo] }} de {{ solicitud.trabajadorNombre }}</span>
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
