<script setup lang="ts">
import { Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SaldoInicialDelCiclo } from '../../servicios/carga-inicial.api';

/** Lo ya anotado: el total, hasta cuándo cuenta, por rubro y, si se puede, corregirlo o quitarlo. */
defineProps<{ saldo: NonNullable<SaldoInicialDelCiclo['saldo']>; sePuede: boolean }>();
const emit = defineEmits<{ corregir: []; quitar: [] }>();
</script>

<template>
  <TarjetaBase>
    <p class="text-xs text-tierra-500">Ya gastado hasta el {{ formatearFecha(saldo.fechaDeCorte) }}</p>
    <p class="text-2xl font-semibold tabular-nums">{{ formatearMonto(saldo.total) }}</p>
    <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      <div v-for="renglon in saldo.renglones" :key="renglon.rubroId" class="flex justify-between gap-2">
        <dt class="min-w-0 text-tierra-600 dark:text-tierra-300">{{ renglon.rubroNombre }}</dt>
        <dd class="shrink-0 tabular-nums">{{ formatearMonto(renglon.monto) }}</dd>
      </div>
    </dl>
    <div v-if="sePuede" v-permiso="'cultivos.ciclos.cargar-saldo-inicial'" class="mt-4 flex flex-wrap gap-2">
      <BotonBase variante="secundario" :icono="Pencil" @click="emit('corregir')">Corregir</BotonBase>
      <BotonBase variante="fantasma" :icono="Trash2" @click="emit('quitar')">Quitar</BotonBase>
    </div>
  </TarjetaBase>
</template>
