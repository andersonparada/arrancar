<script setup lang="ts">
import { AL_EMITIR } from '../../composables/cobros/usar-reimpresion';
import { CircleCheck, Plus, Printer } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { detallesDeLaFicha } from '../../composables/cobros/ficha-de-cobro';
import { tituloDelCobro } from '../../composables/cobros/lista-de-cobros';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import AvisosDelCobro from './AvisosDelCobro.vue';

/** Lo que se ve al registrar el cobro: el resumen, los avisos del servidor y a dónde seguir (el recibo primero). */
defineProps<{ cobro: CobroConDetalle }>();
defineEmits<{ otro: [] }>();
const conBancos = usarSesion().moduloActivo('bancos');
const enlace =
  'inline-flex items-center justify-center rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-tierra-800 ring-1 ring-tierra-200 hover:bg-tierra-100 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-700 dark:hover:bg-tierra-700';
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-start gap-3" role="status">
      <CircleCheck class="mt-0.5 size-6 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
      <p class="font-medium">Cobro registrado. {{ tituloDelCobro(cobro) }} de {{ cobro.clienteNombre }}.</p>
    </div>
    <DatosDelRegistro :detalles="detallesDeLaFicha(cobro, conBancos)" />
    <AvisosDelCobro :avisos="cobro.avisos" titulo="Revise estos avisos" />
    <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
      <RouterLink
        :to="{ name: 'cuentas-por-cobrar.cobros.ficha', params: { id: cobro.id }, query: AL_EMITIR }"
        :class="enlace"
      >
        Ver el cobro
      </RouterLink>
      <RouterLink :to="{ name: 'cuentas-por-cobrar.cobros.recibo', params: { id: cobro.id } }" :class="enlace">
        <Printer class="mr-2 size-4" aria-hidden="true" />
        Imprimir el recibo
      </RouterLink>
      <BotonBase :icono="Plus" @click="$emit('otro')">Registrar otro cobro</BotonBase>
    </div>
  </div>
</template>
