<script setup lang="ts">
import { useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import {
  avisoDeLaMarca,
  AVISO_DE_SOPORTE_DEFINITIVO,
  AVISO_DE_SOPORTE_TARDIO,
  LARGO_DEL_NUMERO,
  type EdicionDeSoporte,
} from '../../composables/ajustes/soporte-posterior';
import { TIPOS_DE_SOPORTE } from '../../composables/ajustes/textos-de-ajuste';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';

/** Completar el soporte de un faltante ya aprobado: número y archivo del acta o la denuncia. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeSoporte>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const idArchivo = useId();

function alElegir(evento: Event): void {
  edicion.value.archivo = (evento.target as HTMLInputElement).files?.[0] ?? null;
}
</script>

<template>
  <VentanaModal :abierta="edicion.linea !== null" titulo="Completar el soporte" @cerrar="emit('cerrar')">
    <form
      v-if="edicion.linea"
      id="form-de-soporte-posterior"
      class="space-y-4"
      novalidate
      @submit.prevent="emit('guardar')"
    >
      <p class="text-sm">
        Faltante de
        {{ formatearCantidadDeInventario(edicion.linea.cantidad.replace('-', ''), edicion.linea.unidadBaseNombre) }} de
        «{{ edicion.linea.articuloNombre }}». Quedará con soporte; las existencias no cambian.
      </p>
      <ul role="note" class="space-y-1 rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
        <li>{{ AVISO_DE_SOPORTE_TARDIO }}</li>
        <li v-if="avisoDeLaMarca(edicion.linea)">{{ avisoDeLaMarca(edicion.linea) }}</li>
      </ul>
      <CampoTexto
        v-model="edicion.numero"
        etiqueta="Número del acta o la denuncia"
        requerido
        :longitud-maxima="LARGO_DEL_NUMERO"
        :error="errores.soporteNumero"
      />
      <div>
        <label :for="idArchivo" class="mb-1 block text-sm font-medium">Archivo (PDF o foto)</label>
        <input
          :id="idArchivo"
          type="file"
          :accept="TIPOS_DE_SOPORTE"
          required
          :aria-invalid="!!errores.archivo"
          :aria-describedby="errores.archivo ? `${idArchivo}-error ${idArchivo}-firme` : `${idArchivo}-firme`"
          class="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-tierra-100 file:px-3 file:font-medium dark:file:bg-tierra-700 dark:file:text-tierra-100"
          @change="alElegir"
        />
        <p
          v-if="errores.archivo"
          :id="`${idArchivo}-error`"
          role="alert"
          class="mt-1 text-sm text-red-700 dark:text-red-300"
        >
          {{ errores.archivo }}
        </p>
      </div>
      <p :id="`${idArchivo}-firme`" class="text-sm font-medium">{{ AVISO_DE_SOPORTE_DEFINITIVO }}</p>
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-soporte-posterior" :cargando="enviando">Completar soporte</BotonBase>
    </template>
  </VentanaModal>
</template>
