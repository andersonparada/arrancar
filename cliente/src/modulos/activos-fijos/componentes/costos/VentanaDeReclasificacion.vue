<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { ReclasificacionDeCosto } from '../../composables/costos/usar-reclasificacion-de-costo';

/** Pasar un costo a otro activo en construcción: dice qué pasará, pide el destino y el motivo (queda en la auditoría). */
const props = defineProps<{ reclasificacion: ReclasificacionDeCosto }>();
const r = props.reclasificacion;
</script>

<template>
  <VentanaModal :abierta="r.costo.value !== null" titulo="Pasar costo a otro activo" @cerrar="r.cerrar">
    <form id="form-de-reclasificacion" class="space-y-4" novalidate @submit.prevent="r.confirmar">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ r.texto.value }}</p>
      <CampoSelector
        v-model="r.destinoId.value"
        etiqueta="Activo de destino"
        :opciones="r.opciones.value"
        requerido
        :error="r.errores.value.activoDestinoId"
      />
      <CampoTexto
        v-model="r.motivo.value"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        contar
        :error="r.errores.value.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="r.cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-reclasificacion" :cargando="r.enviando.value">Pasar costo</BotonBase>
    </template>
  </VentanaModal>
</template>
