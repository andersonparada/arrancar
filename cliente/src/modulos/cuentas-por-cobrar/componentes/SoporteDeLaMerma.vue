<script setup lang="ts" generic="R extends Pick<RespuestaDeMercaderia, 'causa' | 'causaConcreta' | 'soporteNumero'>">
import { computed, ref } from 'vue';
import { FileUp, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';
import { avisoDeSoporte, type RespuestaDeMercaderia } from '../composables/mercaderia-de-anulacion';
import type { ArchivoSubido } from '../composables/usar-soporte-de-merma';

/** El número y el archivo del acta o la denuncia. No son obligatorios, pero el archivo no vale sin su número. */
const props = withDefaults(
  defineProps<{ archivo: ArchivoSubido | null; subiendo: boolean; puedeAdjuntar?: boolean }>(),
  { puedeAdjuntar: true },
);
const respuesta = defineModel<R>({ required: true });
const emit = defineEmits<{ subir: [archivo: File]; quitar: [] }>();
const selector = ref<HTMLInputElement | null>(null);
const aviso = computed(() => avisoDeSoporte(respuesta.value, props.archivo !== null));

function alElegir(): void {
  const elegido = selector.value?.files?.[0];
  if (elegido) emit('subir', elegido);
  if (selector.value) selector.value.value = '';
}
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">Acta o denuncia</legend>
    <CampoTexto
      v-model="respuesta.soporteNumero"
      etiqueta="Número del acta o de la denuncia"
      :longitud-maxima="60"
      :requerido="archivo !== null"
      ayuda="Si ya la tiene, adjúntela ahora. También puede completarla después, en el ajuste. En el régimen general del IVA, el faltante queda marcado «Requiere factura» aunque la complete después."
    />
    <div v-if="puedeAdjuntar" class="flex flex-wrap items-center gap-2">
      <BotonBase variante="secundario" :icono="FileUp" :cargando="subiendo" @click="selector?.click()">
        {{ archivo ? 'Cambiar el archivo' : 'Adjuntar el archivo' }}
      </BotonBase>
      <template v-if="archivo">
        <span class="min-w-0 truncate text-sm" role="status">{{ archivo.nombre }}</span>
        <BotonBase variante="secundario" :icono="Trash2" @click="emit('quitar')">Quitar</BotonBase>
      </template>
      <input
        ref="selector"
        type="file"
        :accept="ACEPTAR_PDF_O_FOTO"
        class="hidden"
        aria-label="Elegir el acta o la denuncia (PDF o foto)"
        @change="alElegir"
      />
    </div>
    <p v-if="aviso" role="status" class="text-sm text-amber-800 dark:text-amber-200">{{ aviso }}</p>
  </fieldset>
</template>
