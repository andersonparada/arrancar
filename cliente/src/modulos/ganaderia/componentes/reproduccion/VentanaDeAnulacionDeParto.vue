<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EdicionDeAnulacionDeParto } from '../../composables/reproduccion/edicion-de-anulacion';

/** Anular un parto pide el motivo y dice qué pasa con sus crías (en cerdas, con los lechones del lote). */
defineProps<{ errores: Record<string, string>; enviando: boolean; camada?: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeParto>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el parto" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-parto" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="edicion.parto && camada" class="text-sm text-tierra-600 dark:text-tierra-300">
        Parto del {{ formatearFecha(edicion.parto.fecha) }}. Al anularlo se quitan del lote los
        {{ edicion.parto.criasVivas }} lechones que entraron. Si ya se destetó, anule antes el destete; si alguno murió,
        anule antes esas muertes. La categoría de la madre no cambia sola: si la pasó por este parto, corríjala en su
        ficha.
      </p>
      <p v-else-if="edicion.parto" class="text-sm text-tierra-600 dark:text-tierra-300">
        Parto del {{ formatearFecha(edicion.parto.fecha) }}. Al anularlo se eliminan las crías que creó y la lactancia
        vuelve a como estaba. Solo se puede si las crías no tienen más historia que sus pesos. La categoría de la madre
        no cambia sola: si la pasó por este parto, corríjala en su ficha.
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo de la anulación"
        multilinea
        requerido
        :longitud-maxima="300"
        :ayuda="`Por ejemplo: se registró a la ${camada ? 'cerda' : 'vaca'} equivocada.`"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anulacion-de-parto" variante="peligro" :cargando="enviando">
        Anular parto
      </BotonBase>
    </template>
  </VentanaModal>
</template>
