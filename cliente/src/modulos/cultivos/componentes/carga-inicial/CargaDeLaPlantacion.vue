<script setup lang="ts">
import type { Ligadura } from '../../composables/carga-inicial/usar-ligadura';
import VentanaDeLigadura from './VentanaDeLigadura.vue';
import VentanaDeMotivoDeCarga from './VentanaDeMotivoDeCarga.vue';

/** Lo que la ficha dice de una plantación que venía de antes, y las ventanas para ligarla o desligarla. */
const props = defineProps<{ ligadura: Ligadura; plantacion: string }>();
const { lectura, ligado, desligado } = props.ligadura;
</script>

<template>
  <template v-if="lectura">
    <p v-if="lectura.ligada" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
      Su activo ya estaba entre sus activos fijos cuando empezó: el costo está en ese activo, y allí se atienden su
      depreciación y su baja.
    </p>
    <p v-else-if="lectura.motivoSinLigar" class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ lectura.motivoSinLigar.mensaje }}
    </p>
    <VentanaDeLigadura
      v-model="ligado.edicion.value"
      :lectura="lectura"
      :plantacion="plantacion"
      :errores="ligado.errores.value"
      :enviando="ligado.enviando.value"
      @cerrar="ligado.edicion.value.abierta = false"
      @guardar="ligado.guardar"
    />
    <VentanaDeMotivoDeCarga
      v-model="desligado.edicion.value"
      titulo="Desligar el activo"
      :mensaje="`«${plantacion}» vuelve a estar en formación y su ciclo de formación se reabre. El activo fijo sigue igual.`"
      boton="Desligar"
      ayuda="Por ejemplo: «Elegí el activo equivocado»."
      :error="desligado.errores.value.motivo"
      :enviando="desligado.enviando.value"
      @cerrar="desligado.edicion.value.abierta = false"
      @guardar="desligado.guardar"
    />
  </template>
</template>
