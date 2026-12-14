<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeTerminacion } from '../../composables/trabajadores/edicion-de-cambios-de-ficha';
import { OPCIONES_DE_CAUSA_DE_FIN, opcionesPorTexto } from '../../composables/trabajadores/opciones-de-trabajador';

/** Terminar la relación: la fecha y la causa. Cierra la condición vigente y deja a la persona fuera de las planillas siguientes. */
defineProps<{ errores: Record<string, string>; enviando: boolean; nombre: string }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeTerminacion>({ required: true });
const causas = opcionesPorTexto(OPCIONES_DE_CAUSA_DE_FIN);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Terminar relación" @cerrar="emit('cerrar')">
    <form id="form-terminacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Se termina la relación de {{ nombre }}: se cierra su condición vigente y ya no entra en las planillas
        siguientes. Si se equivoca, puede anular la terminación desde la ficha.
      </p>
      <CampoTexto
        v-model="edicion.fechaDeFin"
        etiqueta="Último día de trabajo"
        tipo="date"
        requerido
        :error="errores.fechaDeFin"
      />
      <CampoSelector
        v-model="edicion.causaDeFin"
        etiqueta="Causa"
        requerido
        :opciones="causas"
        :error="errores.causaDeFin"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" variante="peligro" form="form-terminacion" :cargando="enviando"
        >Terminar relación</BotonBase
      >
    </template>
  </VentanaModal>
</template>
