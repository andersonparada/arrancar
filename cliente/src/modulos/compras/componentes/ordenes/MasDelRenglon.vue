<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { RenglonDeOrden } from '../../composables/ordenes/edicion-de-orden';
import type { OpcionesDeOrden } from '../../servicios/ordenes.api';

const props = defineProps<{ opciones: OpcionesDeOrden; indice: number; errores: Record<string, string> }>();
const renglon = defineModel<RenglonDeOrden>({ required: true });

const error = (campo: string) => props.errores[`lineas.${props.indice}.${campo}`];
const combustibles = computed(() => [
  { valor: '', texto: 'No es combustible' },
  ...props.opciones.combustibles.map((c) => ({ valor: c.id, texto: c.nombre })),
]);
const sinIva = computed({
  get: () => !renglon.value.precioConIva,
  set: (valor: boolean) => (renglon.value.precioConIva = !valor),
});
</script>

<template>
  <details class="group">
    <summary class="cursor-pointer text-sm font-medium text-campo-800 dark:text-campo-300">
      Más de esta cosa: descripción, precio sin IVA, combustible
    </summary>
    <div class="mt-3 flex flex-col gap-3">
      <CampoTexto
        v-if="renglon.articuloId"
        v-model="renglon.descripcion"
        etiqueta="Cómo se lee en la orden"
        :longitud-maxima="300"
        :error="error('descripcion')"
      />
      <CampoTexto
        v-if="!renglon.precioUnitario"
        v-model="renglon.montoEstimado"
        etiqueta="Cuánto calcula que costará en total"
        modo-de-entrada="decimal"
        ayuda="Solo si todavía no le han dado el precio."
        :error="error('montoEstimado')"
      />
      <CampoInterruptor v-model="sinIva" etiqueta="Al precio hay que sumarle el IVA" />
      <CampoInterruptor v-model="renglon.exento" etiqueta="Esto no paga IVA (exento)" />
      <template v-if="opciones.combustibles.length && !renglon.articuloId">
        <CampoSelector v-model="renglon.combustibleId" etiqueta="Combustible" :opciones="combustibles" />
        <CampoTexto
          v-if="renglon.combustibleId"
          v-model="renglon.galones"
          etiqueta="Galones"
          modo-de-entrada="decimal"
          :error="error('combustible.galones')"
        />
      </template>
    </div>
  </details>
</template>
