<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { TEXTOS_DE_PAPEL, type EdicionDePapel } from '../../composables/trabajadores/edicion-de-contrato';

/** Anotar una fecha del contrato: envío a la DGT, constancia del contrato verbal o envío de una modificación. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePapel>({ required: true });
const textos = computed(() => TEXTOS_DE_PAPEL[edicion.value.clase]);
const errorDeLaFecha = (errores: Record<string, string>): string | undefined =>
  errores.fechaDeEnvioADgt ?? errores.constanciaVerbalEntregadaEn ?? errores.fechaDeCelebracion;
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form id="form-papel" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.fecha"
        :etiqueta="textos.etiqueta"
        tipo="date"
        :error="errorDeLaFecha(errores)"
        :ayuda="textos.ayuda"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-papel" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
