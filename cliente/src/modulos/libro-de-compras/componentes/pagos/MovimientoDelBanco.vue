<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { avisoDeMovimientos, opcionesDeMovimiento } from '../../composables/pagos/opciones-del-pago';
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
    const anterior = elegido.value?.id === id ? elegido.value : null;
    elegido.value = movimientos.find((m) => m.id === id) ?? anterior;
  },
  { immediate: true },
);
const lista = computed(() => opcionesDeMovimiento(props.opciones.movimientos, elegido.value));
const aviso = computed(() => {
  const { buscado, movimientos, hayMas } = props.opciones;
  return avisoDeMovimientos({ buscado, cantidad: movimientos.length, hayMas });
});
/** Solo al pagar existe «No sé todavía». */
const admiteNoSe = computed(() => !props.devolucion && !props.aclarar);
</script>

<template>
  <p v-if="opciones.sinAccesoAlBanco" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ textos.sinAccesoAlBanco }}
    {{ admiteNoSe ? textos.sinAccesoElijaNoSe : textos.sinAccesoPidaAQuienVe }}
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
      <RouterLink v-permiso="'bancos.movimientos.ver'" class="font-medium underline" to="/bancos/movimientos">
        Ir a anotarlo
      </RouterLink>
    </p>
  </div>
</template>
