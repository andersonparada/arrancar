<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { admiteDocumentos, ofreceDenuncia, opcionesDeTipoDeActa } from '../../composables/bajas/edicion-del-acta';
import type { Baja, TipoDeActa } from '../../servicios/bajas.api';
import DocumentoDeBaja from './DocumentoDeBaja.vue';

/**
 * El acta firmada y la denuncia de la baja. Se suben con el permiso de crear bajas (`puedeSubir`); el servidor no
 * admite documentos en una baja anulada, y por eso solo se ven los que tenía.
 */
defineProps<{
  baja: Baja;
  puedeSubir: boolean;
  enviando: boolean;
  error: string | undefined;
  direccionDelActa: string;
  direccionDeLaDenuncia: string;
}>();
const emit = defineEmits<{ subirActa: [archivo: File]; subirDenuncia: [archivo: File] }>();
const tipoDeActa = defineModel<TipoDeActa | null>('tipoDeActa', { required: true });
const tipos = opcionesDeTipoDeActa();
</script>

<template>
  <TarjetaBase class="space-y-5 print:hidden">
    <h2 class="text-base font-semibold">Documentos de la baja</h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Imprima el acta, fírmenla y suba aquí la foto o el PDF. Sin el acta firmada, el sistema deja un aviso en la baja.
    </p>
    <CampoSelector
      v-if="admiteDocumentos(baja) && puedeSubir"
      :model-value="tipoDeActa ?? baja.tipoDeActa"
      etiqueta="Tipo de acta que se va a subir"
      :opciones="tipos"
      texto-vacio="Elija el tipo"
      @update:model-value="tipoDeActa = $event ?? null"
    />
    <DocumentoDeBaja
      titulo="Acta firmada"
      :tiene="baja.tieneActa"
      :direccion="direccionDelActa"
      :puede-subir="puedeSubir && admiteDocumentos(baja)"
      :enviando="enviando"
      texto-vacio="Aún no se subió el acta firmada."
      @subir="emit('subirActa', $event)"
    />
    <DocumentoDeBaja
      v-if="ofreceDenuncia(baja)"
      titulo="Denuncia"
      :tiene="baja.tieneDenuncia"
      :direccion="direccionDeLaDenuncia"
      :puede-subir="puedeSubir && admiteDocumentos(baja)"
      :enviando="enviando"
      texto-vacio="Aún no se subió la denuncia (la certificación del Ministerio Público o de la PNC)."
      @subir="emit('subirDenuncia', $event)"
    />
    <p v-if="error" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">{{ error }}</p>
  </TarjetaBase>
</template>
