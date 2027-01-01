<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  productosEnLaVenta,
  textoDelTotal,
  type LineaDelCarrito,
  type TotalesDelCarrito,
} from '../composables/edicion-de-venta';
import type { EstadoDeProducto } from '../composables/existencias-del-mostrador';
import type { CambioDeLotes } from '../composables/lotes-de-la-linea';
import type { DetalleDeLinea } from '../composables/lotes-en-pantalla';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import type { ModoDelMonto, OfertaPorMonto } from '../composables/venta-por-monto';
import CarritoDeVenta from './CarritoDeVenta.vue';
import VentanaDeMonto from './VentanaDeMonto.vue';
import RejillaDeProductos from './RejillaDeProductos.vue';

/**
 * La venta a la vista: productos a la izquierda y venta a la derecha en pantallas anchas; en el celular, productos con
 * una barra fija abajo (total y Cobrar) y la venta completa en una hoja que se abre con «Ver venta».
 */
const props = defineProps<{
  productos: ProductoDelMostrador[];
  categorias: string[];
  hayProductos: boolean;
  pausado: boolean;
  lineas: LineaDelCarrito[];
  totales: TotalesDelCarrito;
  problema: string | null;
  puedeCobrar: boolean;
  estados: ReadonlyMap<string, EstadoDeProducto>;
  detalles: Record<string, DetalleDeLinea>;
  porMonto: ReadonlyMap<string, OfertaPorMonto>;
}>();
const texto = defineModel<string>('texto', { required: true });
const categoria = defineModel<string | null>('categoria', { required: true });
const emit = defineEmits<{
  elegir: [producto: ProductoDelMostrador];
  leido: [codigo: string];
  sumar: [productoId: string, delta: number];
  cantidad: [productoId: string, texto: string];
  precio: [productoId: string, texto: string];
  descuento: [productoId: string];
  quitar: [productoId: string];
  vaciar: [];
  cobrar: [];
  lotes: [productoId: string, parte: string, cambio: CambioDeLotes];
  monto: [oferta: OfertaPorMonto, centavos: number, modo: ModoDelMonto];
}>();

const hojaAbierta = ref(false);
/** El producto cuyo monto se está escribiendo. */
const pidiendo = ref<{ productoId: string; modo: ModoDelMonto } | null>(null);
const oferta = computed(() => (pidiendo.value && props.porMonto.get(pidiendo.value.productoId)) || null);
const pedirMonto = (productoId: string, modo: ModoDelMonto) => (pidiendo.value = { productoId, modo });
function ponerElMonto(centavos: number): void {
  if (oferta.value && pidiendo.value) emit('monto', oferta.value, centavos, pidiendo.value.modo);
  pidiendo.value = null;
}
const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const cobrar = () => {
  hojaAbierta.value = false;
  emit('cobrar');
};
</script>

<template>
  <div class="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6 print:hidden">
    <RejillaDeProductos
      v-model:texto="texto"
      v-model:categoria="categoria"
      :productos="productos"
      :categorias="categorias"
      :hay-productos="hayProductos"
      :pausado="pausado"
      :estados="estados"
      :por-monto="porMonto"
      @monto="pedirMonto($event, 'sumar')"
      @elegir="emit('elegir', $event)"
      @leido="emit('leido', $event)"
    />
    <aside
      class="hidden rounded-xl bg-white p-4 ring-1 ring-tierra-200 lg:sticky lg:top-4 lg:block dark:bg-tierra-900 dark:ring-tierra-700"
    >
      <CarritoDeVenta
        :lineas="lineas"
        :detalles="detalles"
        :totales="totales"
        :problema="problema"
        :puede-cobrar="puedeCobrar"
        :por-monto="porMonto"
        @monto="pedirMonto($event, 'poner')"
        @sumar="(id, delta) => emit('sumar', id, delta)"
        @cantidad="(id, valor) => emit('cantidad', id, valor)"
        @precio="(id, valor) => emit('precio', id, valor)"
        @descuento="emit('descuento', $event)"
        @quitar="emit('quitar', $event)"
        @vaciar="emit('vaciar')"
        @lotes="(id, parte, cambio) => emit('lotes', id, parte, cambio)"
        @cobrar="cobrar"
      />
    </aside>

    <div
      v-if="lineas.length > 0"
      class="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-tierra-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden dark:border-tierra-700 dark:bg-tierra-900"
    >
      <button type="button" class="min-w-0 flex-1 text-left" @click="hojaAbierta = true">
        <span class="block text-xs text-tierra-600 dark:text-tierra-300"
          >{{ productosEnLaVenta(lineas.length) }} · Ver venta</span
        >
        <span class="block text-xl font-bold tabular-nums">{{ textoDelTotal(totales, enMonto) }}</span>
      </button>
      <BotonBase class="px-6 py-3 text-base" :deshabilitado="!puedeCobrar || !!problema" @click="cobrar"
        >Cobrar</BotonBase
      >
    </div>

    <VentanaModal :abierta="hojaAbierta" titulo="Venta en curso" @cerrar="hojaAbierta = false">
      <CarritoDeVenta
        :lineas="lineas"
        :detalles="detalles"
        :totales="totales"
        :problema="problema"
        :puede-cobrar="puedeCobrar"
        :por-monto="porMonto"
        @monto="pedirMonto($event, 'poner')"
        @sumar="(id, delta) => emit('sumar', id, delta)"
        @cantidad="(id, valor) => emit('cantidad', id, valor)"
        @precio="(id, valor) => emit('precio', id, valor)"
        @descuento="emit('descuento', $event)"
        @quitar="emit('quitar', $event)"
        @vaciar="emit('vaciar')"
        @lotes="(id, parte, cambio) => emit('lotes', id, parte, cambio)"
        @cobrar="cobrar"
      />
    </VentanaModal>
    <VentanaDeMonto
      :oferta="oferta"
      :linea="lineas.find((linea) => linea.productoId === oferta?.productoId)"
      :modo="pidiendo?.modo ?? 'sumar'"
      @guardar="ponerElMonto"
      @cerrar="pidiendo = null"
    />
  </div>
</template>
