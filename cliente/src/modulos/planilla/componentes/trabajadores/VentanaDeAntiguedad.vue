<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAntiguedad } from '../../composables/trabajadores/edicion-de-contrato';

/**
 * Corregir desde cuándo corre la antigüedad (la propone el servidor al reingresar o por sustitución patronal, art. 23).
 * Pide el motivo y queda en la auditoría; no puede ser posterior al inicio de la relación.
 */
defineProps<{ errores: Record<string, string>; enviando: boolean; inicio: string }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAntiguedad>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Corregir la antigüedad" @cerrar="emit('cerrar')">
    <form id="form-antiguedad" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        La antigüedad define las vacaciones y la indemnización. Cámbiela solo si la persona ya trabajaba antes para el
        mismo patrono o por sustitución patronal. Queda registrada con su motivo.
      </p>
      <CampoTexto
        v-model="edicion.antiguedadDesde"
        etiqueta="Antigüedad desde"
        tipo="date"
        requerido
        :maximo="inicio"
        :error="errores.antiguedadDesde"
        ayuda="No puede ser posterior al inicio de la relación."
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Por ejemplo: sustitución patronal, la persona trabajó en la finca desde esa fecha (mínimo 10 letras)."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-antiguedad" :cargando="enviando">Corregir</BotonBase>
    </template>
  </VentanaModal>
</template>
