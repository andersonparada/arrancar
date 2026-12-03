<script setup lang="ts">
import { computed, ref } from 'vue';
import { FileUp } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { llevaComprobante, llevaConcepto, type EdicionDeMovimiento } from '../composables/edicion-de-movimiento';
import type { ConceptoDeCaja, MedioDePago } from '../servicios/tipos-de-caja';

/** Los datos de un movimiento de caja; qué campos salen depende de su tipo. */
const props = defineProps<{
  medios: readonly MedioDePago[];
  conceptos: readonly ConceptoDeCaja[];
  errores: Record<string, string>;
  subiendo: boolean;
  nombreDelComprobante: string | null;
}>();
const edicion = defineModel<EdicionDeMovimiento>({ required: true });
const emit = defineEmits<{ subir: [archivo: File] }>();
const selector = ref<HTMLInputElement | null>(null);

const opcionesDeMedios = computed(() => opcionesDeRegistros([...props.medios], (medio) => medio.nombre, true));
const opcionesDeConceptos = computed(() =>
  opcionesDeRegistros(
    props.conceptos.filter((concepto) => concepto.tipo === edicion.value.tipo),
    (concepto) => concepto.nombre,
    true,
  ),
);
const pideReferencia = computed(
  () =>
    edicion.value.tipo === 'deposito' || props.medios.some((m) => m.id === edicion.value.medioId && m.pideReferencia),
);
const etiquetaDelComprobante = computed(() =>
  edicion.value.tipo === 'deposito' ? 'la boleta del banco' : 'el comprobante',
);

function alElegir(): void {
  const elegido = selector.value?.files?.[0];
  if (elegido) emit('subir', elegido);
  if (selector.value) selector.value.value = '';
}
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.monto" etiqueta="Monto" modo-de-entrada="decimal" requerido :error="errores.monto" />
    <CampoSelector
      v-model="edicion.medioId"
      etiqueta="Medio"
      :opciones="opcionesDeMedios"
      requerido
      :error="errores.medioId"
    />
    <CampoSelector
      v-if="llevaConcepto(edicion.tipo)"
      v-model="edicion.conceptoId"
      etiqueta="Concepto"
      :opciones="opcionesDeConceptos"
      requerido
      :error="errores.conceptoId"
    />
    <CampoTexto
      v-model="edicion.descripcion"
      etiqueta="Descripción"
      :longitud-maxima="200"
      ayuda="Opcional: para qué fue, a quién se pagó."
      :error="errores.descripcion"
    />
    <CampoTexto
      v-if="pideReferencia"
      v-model="edicion.referencia"
      etiqueta="Referencia"
      :longitud-maxima="60"
      ayuda="Número de boleta, de cheque o de transferencia."
      :error="errores.referencia"
    />
    <div v-if="llevaComprobante(edicion.tipo)" class="space-y-1">
      <div class="flex flex-wrap items-center gap-2">
        <BotonBase variante="secundario" :icono="FileUp" :cargando="subiendo" @click="selector?.click()">
          {{ edicion.fotoArchivoId ? 'Cambiar' : 'Adjuntar' }} {{ etiquetaDelComprobante }}
        </BotonBase>
        <span v-if="nombreDelComprobante" class="min-w-0 truncate text-sm">{{ nombreDelComprobante }}</span>
        <input
          ref="selector"
          type="file"
          :accept="ACEPTAR_PDF_O_FOTO"
          class="hidden"
          :aria-label="`Elegir ${etiquetaDelComprobante} (PDF o foto)`"
          @change="alElegir"
        />
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Foto o PDF. Si el monto lo exige, el sistema se lo pedirá antes de registrar.
      </p>
      <p v-if="errores.fotoArchivoId" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ errores.fotoArchivoId }}
      </p>
    </div>
  </div>
</template>
