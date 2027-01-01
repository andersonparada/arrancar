<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  avisoDeMovimientos,
  opcionesDeMovimiento,
  textoDelMovimiento,
} from '../../composables/pagos/opciones-del-pago';
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import type { MovimientoDisponible } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';

/** El cheque, transferencia o crédito de Bancos: se busca en el servidor; sin permiso de verlos, se dice qué hacer. */
const props = defineProps<{ opciones: OpcionesDelPago; devolucion?: boolean; aclarar?: boolean; error?: string }>();
const movimientoId = defineModel<string | null>({ required: true });

const elegido = ref<MovimientoDisponible | null>(null);
// El elegido se recuerda para que buscar otro no lo quite de las opciones.
watch(
  () => [movimientoId.value, props.opciones.movimientos] as const,
  ([id, movimientos]) => {
    const anterior = [elegido.value, props.opciones.yaTiene].find((m) => m?.id === id) ?? null;
    elegido.value = movimientos.find((m) => m.id === id) ?? anterior;
  },
  { immediate: true },
);
const lista = computed(() => opcionesDeMovimiento(props.opciones.movimientos, elegido.value));
const aviso = computed(() => {
  const { buscado, movimientos, hayMas, falloDeBusqueda } = props.opciones;
  if (falloDeBusqueda) return textos.noSeBusco;
  return avisoDeMovimientos({ buscado, cantidad: movimientos.length, hayMas });
});
/** Solo al pagar existe «No sé todavía». */
const admiteNoSe = computed(() => !props.devolucion && !props.aclarar);
/** El que ya tiene, para quien no puede escoger otro. */
const conservado = computed(() =>
  props.opciones.yaTiene?.id === movimientoId.value ? props.opciones.yaTiene : undefined,
);

// Al volver de anotarlo en la otra pestaña, la lista se pide de nuevo.
const alVolver = () => props.opciones.reintentar();
onMounted(() => window.addEventListener('focus', alVolver));
onBeforeUnmount(() => window.removeEventListener('focus', alVolver));
</script>

<template>
  <p v-if="opciones.sinAccesoAlBanco" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ textos.sinAccesoAlBanco }}
    <template v-if="conservado">{{ textos.seMantieneElMovimiento }} {{ textoDelMovimiento(conservado) }}.</template>
    <template v-else>{{ admiteNoSe ? textos.sinAccesoElijaNoSe : textos.sinAccesoPidaAQuienVe }}</template>
  </p>
  <div v-else-if="!opciones.fallo" class="space-y-1">
    <CampoSelector
      v-model="movimientoId"
      :etiqueta="devolucion ? textos.movimientoDevolucion : textos.movimiento"
      requerido
      busqueda-en-servidor
      :opciones="lista"
      :aviso-en-lista="aviso"
      :texto-vacio="textos.movimientoQueYaTiene"
      :error="error"
      @buscar="opciones.buscar"
    />
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ textos.movimientoVacio }} <template v-if="admiteNoSe">{{ textos.movimientoONoSe }}</template>
      <RouterLink
        v-permiso="'bancos.movimientos.crear'"
        class="font-medium underline"
        to="/bancos/movimientos"
        target="_blank"
      >
        {{ textos.irAAnotarlo }}
      </RouterLink>
    </p>
  </div>
</template>
