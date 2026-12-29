<script setup lang="ts">
import { computed, useId } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';
import { avisoDeTasa, textoDeLaTasa } from '../../composables/intereses/edicion-de-intereses';
import type { PactoEnEdicion } from '../../composables/intereses/pacto-en-edicion';
import type { EstadoDeIntereses } from '../../servicios/tipos-de-intereses';

const props = defineProps<{ referencia: EstadoDeIntereses['referencia']; errores: Record<string, string> }>();
const edicion = defineModel<PactoEnEdicion>({ required: true });
const emit = defineEmits<{ archivo: [archivo: File] }>();
const USOS = [
  { valor: 'reventa', texto: 'Compra para revender' },
  { valor: 'produccion', texto: 'Compra para producir' },
];
const id = useId();
const aviso = computed(() => avisoDeTasa(edicion.value.tasaAnual, props.referencia));
const ayudaDeLaTasa = computed(() => (edicion.value.tasaAnual ? textoDeLaTasa(edicion.value.tasaAnual) : ''));

function alElegir(evento: Event): void {
  const archivo = (evento.target as HTMLInputElement).files?.[0];
  if (archivo) emit('archivo', archivo);
}
</script>

<template>
  <CampoNumero
    v-model="edicion.tasaAnual"
    etiqueta="Tasa anual pactada (%)"
    requerido
    :ayuda="ayudaDeLaTasa"
    :error="errores.tasaAnual"
  />
  <p v-if="aviso" class="text-sm font-medium text-red-700 dark:text-red-400" role="alert">{{ aviso.texto }}</p>
  <CampoTexto
    v-if="aviso?.tono === 'aviso'"
    :model-value="edicion.motivoDeLaTasa ?? ''"
    etiqueta="Motivo de la tasa"
    :error="errores.motivoDeLaTasa"
    @update:model-value="edicion.motivoDeLaTasa = $event ?? null"
  />
  <CampoTexto
    v-model="edicion.desde"
    etiqueta="Fecha del documento firmado"
    tipo="date"
    requerido
    ayuda="El interés solo alcanza a las ventas desde esta fecha."
    :error="errores.desde"
  />
  <CampoSelector v-model="edicion.usoDelCliente" etiqueta="Qué clase de cliente es" :opciones="USOS" />
  <CampoTexto
    v-model="edicion.justificacionDelUso"
    etiqueta="Qué revende o produce"
    requerido
    :error="errores.justificacionDelUso"
  />
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-sm font-medium">Pacto firmado (PDF o foto)</label>
    <input :id="id" type="file" :accept="ACEPTAR_PDF_O_FOTO" class="text-sm" @change="alElegir" />
    <p v-if="edicion.archivoId" class="text-sm text-campo-700 dark:text-campo-300">Archivo recibido.</p>
  </div>
  <CampoInterruptor v-model="edicion.entregoCopia" etiqueta="Entregué al cliente su copia firmada" />
</template>
