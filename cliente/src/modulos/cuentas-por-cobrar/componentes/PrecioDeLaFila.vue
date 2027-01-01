<script setup lang="ts">
import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { totalDeLinea, type LineaDelCarrito } from '../composables/edicion-de-venta';
import type { DetalleDeLinea } from '../composables/lotes-en-pantalla';
import {
  admiteOtroPrecio,
  avisoDeRebaja,
  avisoDelPactado,
  porUnidad,
  seleccionarTodo,
  textoDelPrecio,
} from '../composables/precio-escrito';

/**
 * El precio de una línea: a quien puede escribirlo le sale propuesto el normal, para escribir encima (el pactado sale
 * vacío); a los demás, y en un combo o un menú del día, se le dice como siempre.
 */
const props = defineProps<{ linea: LineaDelCarrito; detalle?: DetalleDeLinea }>();
const emit = defineEmits<{ precio: [texto: string] }>();

const sesion = usarSesion();
const editable = computed(
  () => sesion.puede('cuentas-por-cobrar.ventas.escribir-precio') && admiteOtroPrecio(props.linea),
);
/** El precio pactado cuenta mientras se escribe; su aviso espera a que se deje la casilla: a media cifra, saltaría. */
const escribiendo = ref(false);
const alEscribir = (texto: string): void => void (props.linea.pactado && emit('precio', texto));
const unidad = computed(() => porUnidad(props.detalle?.unidad));
/** Lo que se vende por peso se dice por su unidad; lo de pieza, «cada uno». */
const porCuanto = computed(() => {
  const simbolo = props.detalle?.unidad;
  return simbolo && simbolo !== 'u' ? porUnidad(simbolo) : 'cada uno';
});
const aviso = computed(() => {
  if (props.linea.pactado && escribiendo.value) return null;
  const puedeDescontar = sesion.puede('cuentas-por-cobrar.ventas.descontar');
  if (!props.linea.pactado) return avisoDeRebaja(props.linea, puedeDescontar);
  const linea = { nombre: props.linea.nombre, total: totalDeLinea(props.linea) };
  return puedeDescontar ? null : avisoDelPactado(props.linea, linea);
});
</script>

<template>
  <div v-if="editable" class="space-y-1">
    <label class="flex flex-wrap items-center gap-2 text-sm">
      <span>{{ linea.pactado ? 'Precio pactado (Q)' : 'Precio Q' }}</span>
      <CasillaDeNumero
        :valor="textoDelPrecio(linea)"
        :etiqueta="`Precio de ${linea.nombre} ${unidad}`"
        :revisar="errorDeMonto"
        class="h-11 w-28 rounded-lg border-0 bg-white text-center text-base tabular-nums ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 dark:bg-tierra-800 dark:ring-tierra-700"
        @focus="
          seleccionarTodo($event);
          escribiendo = true;
        "
        @blur="escribiendo = false"
        @escribir="alEscribir"
        @cambiar="emit('precio', $event)"
      />
      <span>{{ unidad }}{{ detalle?.conIva ? ', con IVA incluido' : '' }}</span>
    </label>
    <p v-if="aviso" role="status" class="text-sm text-amber-800 dark:text-amber-300">{{ aviso }}</p>
  </div>
  <span v-else-if="linea.pactado" role="status" class="text-sm text-amber-800 dark:text-amber-300">
    No puede escribir precios. Pida a un encargado que registre esta venta.
  </span>
  <span v-else>{{ formatearMonto(centavosATexto(linea.precioEnCentavos)) }} {{ porCuanto }}</span>
</template>
