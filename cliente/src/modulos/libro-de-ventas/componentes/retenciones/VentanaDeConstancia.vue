<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  MAXIMO_DEL_NUMERO_DE_CONSTANCIA,
  type EdicionDeConstancia,
} from '../../composables/retenciones/edicion-de-constancia';
import { textoDeCantidad } from '../../composables/retenciones/datos-de-retenciones';
import { IMPUESTOS, VENTANA_DE_CONSTANCIA as textos } from '../../textos-de-retenciones';
import OpcionesDelMes from './OpcionesDelMes.vue';

/** Registrar la constancia de las retenciones marcadas, con su archivo si ya lo tiene a mano. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
  cliente: string | null;
  /** Lo que la constancia dice de más (positivo) o de menos (negativo) frente a la suma; `null` si cuadra. */
  diferencia: string | null;
  suma: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeConstancia>({ required: true });

const formulario = 'form-constancia';
const idDelArchivo = useId();
const selector = ref<HTMLInputElement | null>(null);
const resumen = computed(
  () =>
    `${textoDeCantidad(edicion.value.retenciones.length, 'retención', 'retenciones')} de ${IMPUESTOS[edicion.value.impuesto]} ` +
    `de ${props.cliente ?? 'un cliente'}, por ${formatearMonto(props.suma)}.`,
);

function alElegirArchivo(): void {
  edicion.value.archivo = selector.value?.files?.[0] ?? null;
}
</script>

<template>
  <VentanaModal :abierta="props.abierta" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form :id="formulario" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.ayuda }}</p>
      <p class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>

      <CampoTexto
        v-model="edicion.numero"
        :etiqueta="textos.numero"
        requerido
        sin-correccion
        :longitud-maxima="MAXIMO_DEL_NUMERO_DE_CONSTANCIA"
        :error="errores.numero"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto v-model="edicion.fecha" tipo="date" :etiqueta="textos.fecha" requerido :error="errores.fecha" />
        <CampoTexto
          v-model="edicion.total"
          :etiqueta="textos.total"
          modo-de-entrada="decimal"
          requerido
          sin-correccion
          placeholder="0.00"
          :ayuda="textos.totalAyuda"
          :error="errores.total"
        />
      </div>
      <p
        v-if="diferencia"
        class="flex gap-2 rounded-lg bg-trigo-300/40 p-3 text-sm text-tierra-800 dark:bg-trigo-500/20 dark:text-trigo-300"
        role="alert"
      >
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          La constancia dice {{ formatearMonto(edicion.total) }} y las retenciones marcadas suman
          {{ formatearMonto(suma) }} (diferencia de {{ formatearMonto(diferencia.replace('-', '')) }}). Revise las
          retenciones marcadas o el total antes de guardar.
        </span>
      </p>

      <p v-if="edicion.impuesto === 'isr'" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ textos.periodoAplicaIsr }}
      </p>
      <OpcionesDelMes v-else v-model="edicion" :errores="errores" />

      <div class="flex flex-col gap-1.5">
        <label :for="idDelArchivo" class="text-sm font-medium text-tierra-700 dark:text-tierra-200">
          {{ textos.archivo }}
        </label>
        <input
          :id="idDelArchivo"
          ref="selector"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          class="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-tierra-100 file:px-3 file:py-2 file:text-sm file:font-medium dark:file:bg-tierra-800"
          :aria-describedby="`${idDelArchivo}-nota`"
          @change="alElegirArchivo"
        />
        <p
          :id="`${idDelArchivo}-nota`"
          class="text-xs"
          :class="errores.archivo ? 'text-red-700 dark:text-red-400' : 'text-tierra-500'"
          :role="errores.archivo ? 'alert' : undefined"
        >
          {{ errores.archivo || textos.archivoAyuda }}
        </p>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" :form="formulario" :cargando="enviando">{{ textos.boton }}</BotonBase>
    </template>
  </VentanaModal>
</template>
