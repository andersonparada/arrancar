<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAutorizacion } from '../../composables/proteccion/edicion-de-acciones-de-proteccion';

/** Anotar la autorización judicial para terminar la relación (CT art. 151 c): juzgado, expediente y fecha. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAutorizacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Autorización judicial" @cerrar="emit('cerrar')">
    <form id="form-autorizacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Anótela antes de terminar la relación: sin ella, el sistema puede impedir el despido de una persona con
        protección registrada.
      </p>
      <CampoTexto
        v-model="edicion.juzgado"
        etiqueta="Juzgado"
        requerido
        :longitud-maxima="120"
        :error="errores.juzgado"
      />
      <CampoTexto
        v-model="edicion.expediente"
        etiqueta="Número de expediente"
        requerido
        sin-correccion
        :longitud-maxima="120"
        :error="errores.expediente"
      />
      <CampoTexto
        v-model="edicion.fechaDeAutorizacion"
        etiqueta="Fecha en que quedó firme la autorización"
        ayuda="La fecha de fin de la terminación no puede ser anterior. Solo cubre el despido justificado."
        tipo="date"
        requerido
        :error="errores.fechaDeAutorizacion"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-autorizacion" :cargando="enviando">Anotar autorización</BotonBase>
    </template>
  </VentanaModal>
</template>
