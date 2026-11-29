<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeSeparacion } from '../../composables/divisiones/edicion-de-division';

/** Separar un activo de N piezas en activos de una pieza; los códigos se pueden escribir o dejar que se propongan. */
defineProps<{ abierta: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeSeparacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Separar en unidades" @cerrar="emit('cerrar')">
    <form id="form-de-separacion" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Este activo tiene {{ edicion.cantidadTotal }} piezas. Se queda con una y se crean
        {{ edicion.cantidadTotal - 1 }} activos nuevos de una pieza cada uno, con partes iguales del costo y de la
        depreciación.
      </p>
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
      <CampoTexto
        v-model="edicion.codigos"
        etiqueta="Códigos de los activos nuevos"
        multilinea
        sin-correccion
        ayuda="Uno por renglón, en orden. Los que falten se proponen solos; puede dejarlo vacío."
        :error="errores.codigos"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        contar
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-separacion" :cargando="enviando">Separar</BotonBase>
    </template>
  </VentanaModal>
</template>
