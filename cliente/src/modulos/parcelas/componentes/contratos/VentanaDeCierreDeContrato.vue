<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { CierreEnCurso } from '../../composables/contratos/usar-cierre-de-contrato';

/**
 * Terminar o anular un contrato: explica qué va a pasar y pide el motivo (y, al terminar, la fecha en que deja de
 * regir). Cada acción tiene sus textos; la ventana es la misma.
 */
defineProps<{
  titulo: string;
  resumen: string;
  textoDelBoton: string;
  /** Pide la fecha de terminación. */
  conFecha?: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
const cierre = defineModel<CierreEnCurso>({ required: true });
</script>

<template>
  <VentanaModal :abierta="cierre.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-cierre-de-contrato" class="space-y-4" @submit.prevent="emit('confirmar')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-if="conFecha"
        v-model="cierre.fecha"
        etiqueta="Deja de regir el"
        tipo="date"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="cierre.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" variante="peligro" form="form-cierre-de-contrato" :cargando="enviando">
        {{ textoDelBoton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
