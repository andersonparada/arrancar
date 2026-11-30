<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDePeriodo, insigniaDePeriodo, nombreDelPeriodo } from '../composables/logica-de-cierre';
import type { Periodo } from '../servicios/periodos.api';

/**
 * Un período de la lista. «Reabrir» solo lo ofrece el último cerrado que no es definitivo (lo dice quien arma la
 * lista a partir de la respuesta del servidor); un mes abierto que ya existe ofrece «Regenerar».
 */
defineProps<{ periodo: Periodo; reabrible: boolean; ocupado: boolean }>();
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
      <BotonBase
        v-if="periodo.estado === 'abierto'"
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
        v-if="reabrible"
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
