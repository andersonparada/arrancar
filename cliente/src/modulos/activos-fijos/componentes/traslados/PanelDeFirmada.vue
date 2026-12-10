<script setup lang="ts">
import DocumentoAdjunto from '@/modulos/core/componentes/archivos/DocumentoAdjunto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';
import { admiteFirmada } from '../../composables/traslados/firmada-de-boleta';
import type { Boleta } from '../../servicios/traslados.api';

/**
 * El escaneo de la boleta ya firmada por quien entrega y quien recibe. Se sube con el permiso de crear traslados
 * y solo mientras la boleta esté vigente; verlo basta con poder ver activos.
 */
defineProps<{ boleta: Boleta; enviando: boolean; error: string | undefined }>();
const emit = defineEmits<{ subir: [archivo: File]; ver: [] }>();
const { puede } = usarSesion();
</script>

<template>
  <TarjetaBase class="mx-auto max-w-3xl print:hidden">
    <DocumentoAdjunto
      titulo="Boleta firmada"
      :archivo="boleta.firmada"
      :aceptar="ACEPTAR_PDF_O_FOTO"
      :puede-subir="puede('activos-fijos.traslados.crear') && admiteFirmada(boleta)"
      :puede-quitar="false"
      puede-ver
      :enviando="enviando"
      :error="error"
      texto-vacio="Aún no se subió la boleta firmada. Imprímala, fírmenla y suba aquí el PDF o la foto."
      :texto-de-subir="boleta.firmada ? 'Reemplazar archivo' : 'Subir boleta firmada'"
      ayuda="PDF hasta 10 MB, o foto JPEG, PNG o WebP hasta 15 MB."
      @subir="emit('subir', $event)"
      @ver="emit('ver')"
    />
  </TarjetaBase>
</template>
