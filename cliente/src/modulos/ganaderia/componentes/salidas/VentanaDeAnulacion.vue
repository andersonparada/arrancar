<script setup lang="ts" generic="T">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacion } from '../../composables/salidas/usar-anulacion';

/** Anular una compra, una venta o una baja: dice qué pasa con los animales y pide el motivo. */
defineProps<{
  titulo: string;
  /** Qué se anula, por ejemplo «Venta 12/2026». */
  rotulo: string;
  /** Lo que pasa al anular, dicho con palabras. */
  consecuencia: string;
  boton: string;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacion<T>>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-salida" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        <strong>{{ rotulo }}.</strong> {{ consecuencia }} Queda anotado en la auditoría con su nombre.
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo de la anulación"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="Por ejemplo: se registró con el animal equivocado."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anulacion-de-salida" variante="peligro" :cargando="enviando">
        {{ boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
