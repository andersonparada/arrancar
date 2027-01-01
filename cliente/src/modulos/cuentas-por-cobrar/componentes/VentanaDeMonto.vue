<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearCantidadDeInventario, formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidadComoTexto, type LineaDelCarrito } from '../composables/edicion-de-venta';
import { porUnidad, precioQueRige } from '../composables/precio-escrito';
import { previsionDelMonto, type ModoDelMonto, type OfertaPorMonto } from '../composables/venta-por-monto';

/** «Deme Q25»: se escribe el dinero y se ve cuánto despachar antes de agregarlo. */
const props = defineProps<{
  oferta: OfertaPorMonto | null;
  linea: LineaDelCarrito | undefined;
  modo: ModoDelMonto;
}>();
const emit = defineEmits<{ guardar: [centavos: number]; cerrar: [] }>();

const texto = ref('');
watch(
  () => props.oferta?.productoId,
  () => (texto.value = ''),
);
const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const enUnidad = (diezmilesimas: number) =>
  formatearCantidadDeInventario(cantidadComoTexto(diezmilesimas), props.oferta?.unidad);
const prevision = computed(() =>
  props.oferta ? previsionDelMonto(texto.value, props.oferta, { anterior: props.linea, modo: props.modo }) : null,
);
const impedido = computed(() => !prevision.value || (prevision.value.falta && !!props.oferta?.bloquea));

function guardar(): void {
  const previsto = prevision.value;
  if (previsto && !impedido.value) emit('guardar', previsto.total - previsto.antes);
}
</script>

<template>
  <VentanaModal
    :abierta="!!oferta"
    :titulo="`${modo === 'sumar' ? 'Vender por monto' : 'Cambiar el monto'}: ${oferta?.nombre ?? ''}`"
    encima
    @cerrar="emit('cerrar')"
  >
    <form v-if="oferta" id="formulario-del-monto" class="space-y-3" @submit.prevent="guardar">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ enMonto(linea ? precioQueRige(linea) : oferta.precioEnCentavos) }} {{ porUnidad(oferta.unidad) }}
      </p>
      <CampoTexto
        v-model="texto"
        etiqueta="¿Cuánto dinero? (Q)"
        modo-de-entrada="decimal"
        autocompletar="off"
        :revisar="errorDeMonto"
      />
      <div aria-live="polite" class="space-y-1">
        <template v-if="prevision">
          <p class="text-2xl font-bold tabular-nums">
            {{ enUnidad(prevision.cantidad) }} · {{ enMonto(prevision.total) }}
          </p>
          <p v-if="prevision.antes > 0" class="text-sm text-tierra-600 dark:text-tierra-300">
            La venta ya lleva {{ enMonto(prevision.antes) }}: quedará en {{ enMonto(prevision.total) }}.
          </p>
          <p v-if="prevision.falta" class="text-sm text-amber-800 dark:text-amber-300">
            <template v-if="oferta.bloquea">
              No alcanza: hay {{ enUnidad(oferta.disponible) }}.
              {{
                prevision.maximoPorPedir > 0
                  ? `Puede ${prevision.antes > 0 ? 'agregar' : 'pedir'} hasta ${enMonto(prevision.maximoPorPedir)}.`
                  : 'La venta ya lleva todo lo que hay.'
              }}
            </template>
            <template v-else>Solo hay {{ enUnidad(oferta.disponible) }}: quedará por descargar.</template>
          </p>
        </template>
        <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
          Escriba lo que pide el cliente, por ejemplo 25. Se cobra exactamente eso.
        </p>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-del-monto" :deshabilitado="impedido">
        {{ modo === 'sumar' ? 'Agregar' : 'Cambiar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
