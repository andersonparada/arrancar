<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { explicacionDeMerma, separoMerma } from '../../composables/ajustes/merma-del-ajuste';
import type { Ajuste } from '../../servicios/ajustes.api';

/** Cómo se separó la merma normal de un inventario físico, y volver a calcularla antes de aprobar. */
defineProps<{ ajuste: Ajuste; recalculando: boolean }>();
const emit = defineEmits<{ recalcular: [] }>();
</script>

<template>
  <TarjetaBase v-if="ajuste.mermas?.length">
    <h2 class="font-semibold">Merma normal</h2>
    <ul class="mt-2 space-y-2">
      <li v-for="calculo in ajuste.mermas" :key="calculo.articuloId">
        <p class="font-medium">{{ calculo.articuloNombre }}</p>
        <p
          v-for="frase in explicacionDeMerma(calculo, separoMerma(ajuste.lineas, calculo.articuloId))"
          :key="frase"
          class="text-sm"
        >
          {{ frase }}
        </p>
      </li>
    </ul>
    <div
      v-if="ajuste.estado === 'por_aprobar' && separoMerma(ajuste.lineas)"
      v-permiso="'inventarios.ajustes.aprobar'"
      class="mt-3 print:hidden"
    >
      <BotonBase variante="secundario" :cargando="recalculando" @click="emit('recalcular')">
        Volver a calcular la merma
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
