<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { RouterLink } from 'vue-router';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { mostrarLaTarjeta } from '../../composables/dia/ir-a-la-casilla';
import type { Formas } from '../../composables/dia/reglas-del-dia';
import type { FormaDeLaPantalla, SiembraParaLabores } from '../../servicios/dias-de-cuadrilla.tipos';
import ElegirLabor from './ElegirLabor.vue';
import TarjetaDeLabor from './TarjetaDeLabor.vue';

/** Las labores del día. Solo una abierta a la vez; al cerrarla se avisa para guardar el borrador. */
const props = defineProps<{
  formas: Formas;
  lista: FormaDeLaPantalla[];
  siembras: SiembraParaLabores[];
  puedeConfigurar: boolean;
}>();
const emit = defineEmits<{ cerrada: [] }>();
const dia = defineModel<edicion.DiaEnEdicion>({ required: true });
const abierta = ref<number | null>(null);
const hayFormas = computed(() => props.lista.length > 0);

function abrir(clave: number | null): void {
  const anterior = abierta.value;
  if (anterior !== null && anterior !== clave) emit('cerrada');
  abierta.value = clave;
  const vista = clave ?? anterior;
  if (vista !== null && vista !== anterior) void nextTick(() => mostrarLaTarjeta(vista, 'start'));
  else if (vista !== null && clave === null) void nextTick(() => mostrarLaTarjeta(vista, 'nearest'));
}
defineExpose({ abrir });
const agregar = (forma: FormaDeLaPantalla) => abrir(edicion.agregarTarjeta(dia.value, forma, props.siembras).clave);
function quitar(clave: number): void {
  edicion.quitarTarjeta(dia.value, clave);
  abrir(null);
}
</script>

<template>
  <section class="space-y-2" aria-labelledby="titulo-labores">
    <h2 id="titulo-labores" class="text-lg font-semibold">¿Qué hicieron?</h2>
    <p v-if="!hayFormas" class="rounded-xl bg-trigo-300/30 p-3 text-sm">
      Todavía no hay labores configuradas. Puede guardar quién vino.
      <RouterLink v-if="puedeConfigurar" :to="{ name: 'planilla.labores' }" class="underline">
        Configurar labores y precios
      </RouterLink>
      <template v-else>Pida a la oficina que las agregue.</template>
    </p>
    <template v-else>
      <ul class="space-y-2">
        <TarjetaDeLabor
          v-for="tarjeta in dia.tarjetas"
          :key="tarjeta.clave"
          :tarjeta="tarjeta"
          :dia="dia"
          :formas="formas"
          :siembras="siembras"
          :abierta="abierta === tarjeta.clave"
          @alternar="abrir(abierta === tarjeta.clave ? null : tarjeta.clave)"
          @quitar="quitar(tarjeta.clave)"
        />
      </ul>
      <ElegirLabor :formas="lista" @elegir="agregar" />
    </template>
  </section>
</template>
