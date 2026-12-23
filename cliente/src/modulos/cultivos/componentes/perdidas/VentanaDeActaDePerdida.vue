<script setup lang="ts">
import { computed, useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';
import {
  ayudasDelActa,
  opcionesDeSoporteDelActa,
  puedeEscribirReferencia,
  resumenDelActa,
  type EdicionDeActa,
} from '../../composables/perdidas/edicion-de-acta';
import { hoyEnIso } from '../../composables/siembra/fechas';

/** El acta o la foto de una pérdida: el archivo, qué documento es y lo que va a pasar al guardar. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeActa>({ required: true });
const id = useId();
const soportes = computed(() =>
  opcionesDeSoporteDelActa(edicion.value.perdida?.soporte ?? 'ninguno', edicion.value.puedeAnular),
);

function alElegir(evento: Event): void {
  edicion.value.archivo = (evento.target as HTMLInputElement).files?.[0] ?? null;
}
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Acta o foto de la pérdida" @cerrar="emit('cerrar')">
    <form id="form-acta-de-perdida" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p v-for="ayuda in ayudasDelActa(edicion)" :key="ayuda" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ ayuda }}
      </p>
      <div class="space-y-1">
        <label :for="id" class="block text-sm font-medium">Archivo (PDF o foto)</label>
        <input
          :id="id"
          type="file"
          :accept="ACEPTAR_PDF_O_FOTO"
          required
          :aria-invalid="!!errores.archivo"
          :aria-describedby="`${id}-ayuda`"
          class="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-tierra-100 file:px-3 file:py-2 file:font-medium file:text-tierra-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:file:bg-tierra-800 dark:file:text-tierra-100"
          @change="alElegir"
        />
        <p
          :id="`${id}-ayuda`"
          :role="errores.archivo ? 'alert' : undefined"
          class="text-sm"
          :class="errores.archivo ? 'font-medium text-red-700 dark:text-red-400' : 'text-tierra-500'"
        >
          {{ errores.archivo ?? 'PDF hasta 10 MB; fotos JPEG, PNG o WebP hasta 15 MB.' }}
        </p>
      </div>
      <CampoSelector v-model="edicion.soporte" etiqueta="Qué documento es" :opciones="soportes" />
      <CampoTexto
        v-if="puedeEscribirReferencia(edicion)"
        v-model="edicion.referencia"
        etiqueta="Número o referencia (opcional)"
        :longitud-maxima="120"
        :ayuda="
          edicion.perdida?.referenciaDelSoporte
            ? `Si lo deja vacío sigue «${edicion.perdida.referenciaDelSoporte}».`
            : undefined
        "
        :error="errores.referencia"
      />
      <div class="space-y-2 rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" aria-live="polite">
        <p v-for="frase in resumenDelActa(edicion, hoyEnIso())" :key="frase">{{ frase }}</p>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-acta-de-perdida" :cargando="enviando">Guardar documento</BotonBase>
    </template>
  </VentanaModal>
</template>
