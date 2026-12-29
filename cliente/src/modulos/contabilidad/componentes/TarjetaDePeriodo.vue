<script setup lang="ts">
import { computed } from 'vue';
import { RefreshCw } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDePeriodo, insigniaDePeriodo, MES_DE_CIERRE, nombreDelPeriodo } from '../composables/logica-de-cierre';
import { rutaDelAnio } from '../composables/arreglos-del-anio';
import type { Periodo } from '../servicios/periodos.api';

/**
 * Un período de la lista. «Reabrir» solo lo ofrece el último cerrado que no es definitivo (lo dice quien arma la
 * lista a partir de la respuesta del servidor); un mes abierto que ya existe ofrece «Regenerar». El período de cierre
 * del ejercicio no se reabre ni regenera como un mes: lleva a la pantalla del año.
 */
const props = defineProps<{ periodo: Periodo; reabrible: boolean; ocupado: boolean }>();
const esDelAnio = computed(() => props.periodo.mes === MES_DE_CIERRE);
const emit = defineEmits<{ reabrir: []; regenerar: [] }>();
</script>

<template>
  <TarjetaDeRegistro
    :titulo="nombreDelPeriodo(periodo)"
    :detalles="detallesDePeriodo(periodo)"
    permiso="contabilidad.periodos.reabrir"
    :insignia="insigniaDePeriodo(periodo)"
    sin-editar
  >
    <template #acciones-extra>
      <RouterLink
        v-if="esDelAnio"
        :to="rutaDelAnio(periodo.ejercicio)"
        class="rounded-lg px-2.5 py-1.5 text-sm font-medium underline underline-offset-2"
      >
        Ver el cierre del año
      </RouterLink>
      <BotonBase
        v-if="!esDelAnio && periodo.estado === 'abierto'"
        v-permiso="'contabilidad.hechos.reprocesar'"
        variante="secundario"
        pequeno
        :icono="RefreshCw"
        :deshabilitado="ocupado"
        @click="emit('regenerar')"
      >
        Regenerar
      </BotonBase>
      <BotonBase
        v-if="!esDelAnio && reabrible"
        v-permiso="'contabilidad.periodos.reabrir'"
        variante="fantasma"
        pequeno
        @click="emit('reabrir')"
      >
        Reabrir
      </BotonBase>
    </template>
  </TarjetaDeRegistro>
</template>
