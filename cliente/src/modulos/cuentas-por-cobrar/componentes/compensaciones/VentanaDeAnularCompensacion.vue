<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacion } from '../../composables/compensaciones/fichas-de-compensacion';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from '../../textos-de-compensaciones';

/** Anular pide el motivo y lo que firmaron los dos, o decir que nunca se llegó a firmar. */
defineProps<{ abierta: boolean; resumen: string; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeAnulacion>({ required: true });
defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="TEXTOS.anular" @cerrar="$emit('cerrar')">
    <form id="form-de-anular-compensacion" class="space-y-4" novalidate @submit.prevent="$emit('guardar')">
      <p class="text-sm font-medium">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <label class="flex items-start gap-3 text-sm">
        <input
          v-model="edicion.porErrorDeRegistro"
          type="checkbox"
          class="mt-0.5 size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
        />
        Fue un error al anotarla y nunca se firmó el papel
      </label>
      <CampoTexto
        v-if="!edicion.porErrorDeRegistro"
        v-model="edicion.referencia"
        etiqueta="Acuerdo de los dos para anular"
        requerido
        :longitud-maxima="100"
        ayuda="Lo que firmaron ambos: anular por un solo lado no revive la deuda ante la otra parte."
        :error="errores.referenciaDeAnulacion"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-anular-compensacion" variante="peligro" :cargando="enviando">
        {{ TEXTOS.anular }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
