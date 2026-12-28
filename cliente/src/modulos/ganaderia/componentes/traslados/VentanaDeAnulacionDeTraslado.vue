<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { numeroDeTraslado } from '../../composables/traslados/detalles-de-traslado';
import { REGRESA_SIN_INSTALACION } from '../../composables/traslados/instalacion-al-trasladar';
import type { EdicionDeAnulacion } from '../../composables/traslados/usar-traslados';

/** Anular un traslado pide el motivo y explica qué pasa: los animales vuelven adonde estaban. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el traslado" @cerrar="emit('cerrar')">
    <form id="form-anulacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="edicion.traslado" class="text-sm text-tierra-600 dark:text-tierra-300">
        Traslado {{ numeroDeTraslado(edicion.traslado) }} de {{ edicion.traslado.cabezas }}
        {{ edicion.traslado.cabezas === 1 ? 'cabeza' : 'cabezas' }}. Al anularlo, los animales vuelven a la finca, el
        potrero y el lote donde estaban. Solo se puede anular si después no se movieron otra vez.
      </p>
      <p v-if="edicion.traslado?.conInstalacion" class="text-sm text-amber-700 dark:text-amber-400">
        {{ REGRESA_SIN_INSTALACION }}
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo de la anulación"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="Por ejemplo: se movió el lote equivocado."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anulacion" variante="peligro" :cargando="enviando">Anular traslado</BotonBase>
    </template>
  </VentanaModal>
</template>
