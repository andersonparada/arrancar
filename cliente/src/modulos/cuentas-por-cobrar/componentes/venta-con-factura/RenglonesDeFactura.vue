<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { totalDeLinea, type LineaDelCarrito } from '../../composables/edicion-de-venta';
import type { LineaEnFactura } from '../../composables/venta-con-factura/edicion-de-factura';
import type { CambioDeLotes } from '../../composables/lotes-de-la-linea';
import type { DetalleDeLinea } from '../../composables/lotes-en-pantalla';
import type { usarOpcionesDeFactura } from '../../composables/venta-con-factura/usar-opciones-de-factura';
import VentanaDeOpciones from '../VentanaDeOpciones.vue';
import RenglonDeFactura from './RenglonDeFactura.vue';

/** Los renglones de la factura, en su orden. */
const props = defineProps<{
  productos: { id: string; nombre: string; codigo: string | null }[];
  carrito: LineaDelCarrito[];
  detalles: DetalleDeLinea[];
  elegibles: ReturnType<typeof usarOpcionesDeFactura>;
  /** Lo que el servidor rechazó, por la clave del renglón. */
  errores: Record<number, Record<string, string>>;
}>();
const lineas = defineModel<LineaEnFactura[]>({ required: true });
defineEmits<{
  agregar: [];
  quitar: [indice: number];
  producto: [indice: number, productoId: string | null];
  lotes: [indice: number, productoId: string, cambio: CambioDeLotes];
}>();
const opciones = computed(() =>
  props.productos.map(({ id, nombre, codigo }) => ({
    valor: id,
    texto: codigo ? `${nombre} (${codigo})` : nombre,
  })),
);
</script>

<template>
  <div class="space-y-3">
    <RenglonDeFactura
      v-for="(linea, indice) in lineas"
      :key="linea.clave"
      v-model="lineas[indice]!"
      :numero="indice + 1"
      :errores="errores[linea.clave]"
      :productos="opciones"
      :detalle="detalles[indice]"
      :eleccion="elegibles.renglones.value[indice]"
      :total-en-centavos="totalDeLinea(carrito[indice]!)"
      :se-puede-quitar="lineas.length > 1"
      @elegir="elegibles.elegir(indice)"
      @producto="$emit('producto', indice, $event)"
      @quitar="$emit('quitar', indice)"
      @lotes="(parte, cambio) => $emit('lotes', indice, parte, cambio)"
    />
    <BotonBase variante="secundario" class="w-full" :icono="Plus" @click="$emit('agregar')">
      Agregar otro renglón
    </BotonBase>
    <VentanaDeOpciones
      :pregunta="elegibles.pregunta.value"
      @confirmar="elegibles.confirmar"
      @cerrar="elegibles.cancelar"
    />
  </div>
</template>
