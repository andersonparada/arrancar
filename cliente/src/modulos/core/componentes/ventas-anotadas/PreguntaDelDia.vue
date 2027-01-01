<script setup lang="ts">
import { computed, useId } from 'vue';
import CampoTexto from '../CampoTexto.vue';
import type { VentasDelDia } from '../../composables/usar-ventas-del-dia';
import { avisoDeOtrasCajas, textoDeLaVenta } from '../../utilidades/ventas-anotadas';
import {
  MAXIMO_DE_VENTAS_DEL_DIA,
  textoDeLaOpcionDelDia,
  textoDeLaPreguntaDelDia,
} from '../../utilidades/ventas-del-dia';
import AvisosDelDia from './AvisosDelDia.vue';
import FalloAlCargarElDia from './FalloAlCargarElDia.vue';

/** «¿Es la factura de las ventas de este día?»: de qué día, de cuáles cajas y cuánto suman. */
const props = defineProps<{ delDia: VentasDelDia }>();
const emit = defineEmits<{ opcion: [valor: string] }>();
// Las mismas referencias del composable: así la plantilla las lee sin tocar la propiedad.
const { dia, factura, resumen, grupos, grupo, sueltas, eleccion, cargando, fallo, cambiarDia, reintentar } =
  props.delDia;
const nombre = useId();
const demasiadas = computed(() => (resumen.value?.cuantas ?? 0) > MAXIMO_DE_VENTAS_DEL_DIA);
const opciones = computed(() => [
  ...grupos.value.map((uno) => ({
    valor: `grupo:${uno.clave}`,
    texto: textoDeLaOpcionDelDia(uno),
  })),
  ...sueltas.value.map((venta) => ({
    valor: `venta:${venta.ventaId}`,
    texto: `Solo la venta ${textoDeLaVenta(venta)}`,
  })),
]);
const pregunta = computed(() =>
  grupo.value ? textoDeLaPreguntaDelDia(grupo.value, dia.value, factura.value.totalCentavos) : null,
);
</script>

<template>
  <div class="space-y-3 text-sm">
    <CampoTexto
      :model-value="dia"
      etiqueta="Día de las ventas"
      tipo="date"
      :maximo="factura.fecha"
      @update:model-value="(valor) => cambiarDia(valor ?? '')"
    />
    <p v-if="cargando" role="status">Cargando las ventas…</p>
    <FalloAlCargarElDia v-else-if="fallo" :mensaje="fallo" @reintentar="reintentar" />
    <p v-else-if="resumen?.deOtraCaja" role="alert" class="font-medium text-trigo-800 dark:text-trigo-300">
      {{ avisoDeOtrasCajas(resumen.cuantas) }}
    </p>
    <p v-else-if="!grupos.length">No hay ventas pequeñas sin factura ese día.</p>
    <p v-if="demasiadas" role="alert" class="font-medium text-trigo-800 dark:text-trigo-300">
      Son más de {{ MAXIMO_DE_VENTAS_DEL_DIA }} ventas. No registre todavía la factura y pida ayuda a soporte.
    </p>
    <fieldset v-if="!cargando && (opciones.length > 1 || (sueltas.length && !grupo))" class="space-y-2">
      <legend class="font-semibold">¿De cuáles es esta factura?</legend>
      <label
        v-for="opcion in opciones"
        :key="opcion.valor"
        class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-tierra-200 p-3 dark:border-tierra-700"
      >
        <input
          type="radio"
          :name="nombre"
          :checked="eleccion === opcion.valor"
          class="size-4 shrink-0 accent-campo-600"
          @change="emit('opcion', opcion.valor)"
        />
        <span class="min-w-0 wrap-break-word">{{ opcion.texto }}</span>
      </label>
    </fieldset>
    <p v-if="!cargando && pregunta" role="status" class="font-medium">{{ pregunta }}</p>
    <AvisosDelDia v-if="!cargando" :del-dia="delDia" />
  </div>
</template>
