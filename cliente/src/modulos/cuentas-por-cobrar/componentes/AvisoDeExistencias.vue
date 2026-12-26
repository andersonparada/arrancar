<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { ExistenciasDelMostrador } from '../servicios/mostrador.api';

/**
 * Lo que quien vende debe saber de la bodega de la caja: de cuál descarga o por qué no puede, y qué hacer. Si la
 * empresa no controla existencias, no dice nada.
 */
const props = defineProps<{ cajaId: string | null; existencias: ExistenciasDelMostrador | null; fallo: boolean }>();
defineEmits<{ reintentar: [] }>();

const sesion = usarSesion();
const puedeAsignar = computed(() => sesion.puede('cuentas-por-cobrar.cajas.editar'));
const controla = computed(() => props.existencias?.controlaExistencias ?? false);
const caja = 'rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100';
</script>

<template>
  <div v-if="fallo" role="alert" class="flex flex-wrap items-center gap-2 print:hidden" :class="caja">
    <p class="min-w-0 flex-1">No se pudo leer la existencia. Puede vender: el sistema la revisa al cobrar.</p>
    <BotonBase variante="secundario" pequeno @click="$emit('reintentar')">Intentar de nuevo</BotonBase>
  </div>
  <div
    v-else-if="controla && existencias?.problema === 'caja_sin_bodega'"
    role="alert"
    class="print:hidden"
    :class="caja"
  >
    Esta caja no tiene bodega: lo que descuenta existencias no se puede vender.
    <span v-if="!puedeAsignar"> Pídalo a quien administra la cuenta: en Cajas, abra esta caja, Editar, Bodega. </span>
    <RouterLink
      v-else-if="cajaId"
      class="font-semibold underline"
      :to="{ name: 'cuentas-por-cobrar.cajas.editar', params: { cajaId } }"
    >
      Asignar bodega
    </RouterLink>
  </div>
  <p v-else-if="controla && existencias?.problema" role="alert" class="print:hidden" :class="caja">
    No tiene acceso a la bodega de esta caja: pida que se la asignen para vender lo que lleva existencia.
  </p>
  <p v-else-if="controla && existencias?.bodega" class="text-xs text-tierra-600 print:hidden dark:text-tierra-300">
    Lo vendido sale de la bodega {{ existencias.bodega.nombre }}.
  </p>
</template>
