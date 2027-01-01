<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  campoDe,
  cambiosDe,
  resumenDeFila,
  type EdicionDeCorreccion,
} from '../../composables/correcciones/edicion-de-correccion';
import FotoDeLaBoleta from './FotoDeLaBoleta.vue';
import ProductoPorCorregir from './ProductoPorCorregir.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean; boleta: File | null; rechazo: string }>();
const emit = defineEmits<{ pedir: []; elegirBoleta: [archivo: File | null] }>();
const edicion = defineModel<EdicionDeCorreccion>({ required: true });
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="emit('pedir')">
    <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="fila in edicion.filas" :key="fila.articuloId">
        <ProductoPorCorregir v-model="fila.correcto" :fila="fila" :error="errores[campoDe(fila.articuloId)]" />
      </li>
    </ul>
    <p v-if="errores.productos" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.productos }}</p>
    <CampoTexto
      :model-value="edicion.motivo"
      etiqueta="¿Qué pasó?"
      placeholder="Ejemplo: se leyó mal la báscula"
      :longitud-maxima="300"
      requerido
      :error="errores.motivo"
      @update:model-value="edicion.motivo = $event ?? ''"
    />
    <CampoTexto
      :model-value="edicion.comprobacion"
      etiqueta="¿Cómo comprobó el peso correcto?"
      placeholder="Ejemplo: se volvió a pesar"
      :longitud-maxima="300"
      requerido
      :error="errores.comprobacion"
      @update:model-value="edicion.comprobacion = $event ?? ''"
    />
    <FotoDeLaBoleta :archivo="boleta" @elegir="emit('elegirBoleta', $event)" />
    <div v-if="cambiosDe(edicion.filas).length" class="text-sm" role="status">
      <p class="font-semibold">Va a pedir que se corrija:</p>
      <ul class="list-disc pl-5">
        <li v-for="fila in cambiosDe(edicion.filas)" :key="fila.articuloId">{{ resumenDeFila(fila) }}</li>
      </ul>
      <p class="mt-1">No cambia nada hasta que la aprueben.</p>
    </div>
    <p v-if="rechazo" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">{{ rechazo }}</p>
    <BotonBase tipo="submit" class="w-full sm:w-auto" :cargando="enviando">Pedir la corrección</BotonBase>
  </form>
</template>
