<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import {
  promedioEscrito,
  queFaltaDelPesajeDeLote,
  type EdicionDePesajeDeLote,
} from '../../composables/pesos/edicion-de-pesaje-de-lote';

/**
 * Pesar un lote entero o una muestra: se escribe cuántas cabezas se pesaron y lo que pesaron juntas. La ventana dice
 * el promedio por cabeza que saldría antes de guardar.
 */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  unidad: UnidadDePeso;
  cabezasDelLote: number;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePesajeDeLote>({ required: true });

const promedio = computed(() => promedioEscrito(edicion.value, props.unidad));
const falta = computed(() => queFaltaDelPesajeDeLote(edicion.value, props.unidad));
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir pesaje del lote' : 'Pesar el lote'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-pesaje-de-lote" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.cabezasPesadas"
        etiqueta="Cabezas pesadas"
        :ayuda="`El lote tiene ${cabezasDelLote} cabezas. Si pesó solo una muestra, escriba cuántas pesó.`"
        modo-de-entrada="numeric"
        sin-correccion
        requerido
        :error="errores.cabezasPesadas"
      />
      <CampoTexto
        v-model="edicion.pesoTotal"
        :etiqueta="`Peso total de esas cabezas (${unidad})`"
        modo-de-entrada="decimal"
        sin-correccion
        requerido
        :error="errores.pesoTotalKg"
      />
      <p class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
        <template v-if="promedio !== null"
          >Promedio por cabeza: <strong>{{ formatearCantidad(promedio, unidad, 2) }}</strong></template
        >
        <template v-else>{{ falta }}</template>
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-pesaje-de-lote" :cargando="enviando" :deshabilitado="!!falta">
        {{ edicion.id ? 'Guardar' : 'Registrar pesaje' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
