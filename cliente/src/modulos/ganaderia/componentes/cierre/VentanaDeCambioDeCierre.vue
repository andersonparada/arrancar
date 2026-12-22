<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { efectoDelCambio, LETRAS_DEL_MOTIVO, type EdicionDeCierre } from '../../composables/cierre/edicion-de-cierre';

/** Cerrar o reabrir Ganadería: pide la fecha (y el motivo al reabrir) y dice qué va a pasar antes de confirmar. */
defineProps<{ maximo: string; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeCierre | null>({ required: true });
const reabrir = computed(() => edicion.value?.modo === 'reabrir');
</script>

<template>
  <VentanaModal
    :abierta="edicion !== null"
    :titulo="reabrir ? 'Reabrir Ganadería' : 'Cerrar Ganadería'"
    @cerrar="emit('cerrar')"
  >
    <form v-if="edicion" id="form-cierre-de-ganaderia" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.fecha"
        :etiqueta="reabrir ? 'Dejar cerrado hasta' : 'Cerrar hasta'"
        tipo="date"
        requerido
        :maximo="maximo"
        :ayuda="reabrir ? 'Una fecha anterior al cierre vigente.' : 'No puede ser una fecha futura.'"
        :error="errores.fecha"
      />
      <CampoTexto
        v-if="reabrir"
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        contar
        :longitud-maxima="LETRAS_DEL_MOTIVO.maximo"
        ayuda="Por qué se reabre; queda en la auditoría."
        :error="errores.motivo"
      />
      <p class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
        {{ efectoDelCambio(edicion) }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-cierre-de-ganaderia"
        :variante="reabrir ? 'peligro' : 'primario'"
        :cargando="enviando"
      >
        {{ reabrir ? 'Reabrir' : 'Cerrar Ganadería' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
