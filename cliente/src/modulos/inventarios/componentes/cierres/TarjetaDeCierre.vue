<script setup lang="ts">
import { PackageSearch } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeCierre, nombreDelMes } from '../../composables/cierres/logica-de-cierre';
import type { Cierre } from '../../servicios/cierres.api';

/**
 * Un mes de la lista de cierres. Un mes cerrado ofrece sus existencias; solo el último cerrado ofrece «Reabrir», y
 * un mes reabierto ya no tiene foto vigente.
 */
defineProps<{ cierre: Cierre; reabrible: boolean }>();
const emit = defineEmits<{ ver: []; reabrir: [] }>();
</script>

<template>
  <TarjetaDeRegistro
    :titulo="nombreDelMes(cierre.periodo)"
    :detalles="detallesDeCierre(cierre)"
    permiso="inventarios.cierres.reabrir"
    :insignia="cierre.estado === 'reabierto' ? 'Reabierto' : undefined"
    :class="{ 'opacity-70': cierre.estado === 'reabierto' }"
    sin-editar
  >
    <template #acciones-extra>
      <BotonBase
        v-if="cierre.estado === 'cerrado'"
        variante="secundario"
        pequeno
        :icono="PackageSearch"
        @click="emit('ver')"
      >
        Ver existencias
      </BotonBase>
      <BotonBase
        v-if="reabrible"
        v-permiso="'inventarios.cierres.reabrir'"
        variante="fantasma"
        pequeno
        @click="emit('reabrir')"
      >
        Reabrir
      </BotonBase>
    </template>
  </TarjetaDeRegistro>
</template>
