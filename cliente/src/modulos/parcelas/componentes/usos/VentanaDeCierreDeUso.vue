<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { nombreDelUso } from '../../composables/usos/edicion-de-uso';
import type { CierreEnCurso } from '../../composables/usos/usar-usos-de-parcela';

/** Fijar el último día de un período (o corregirlo si ya estaba cerrado). */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const cierre = defineModel<CierreEnCurso>({ required: true });

const titulo = computed(() => (cierre.value.uso?.hasta ? 'Corregir cierre del uso' : 'Cerrar uso'));
</script>

<template>
  <VentanaModal :abierta="cierre.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-cierre-uso" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="cierre.uso" class="text-sm">
        {{ nombreDelUso(cierre.uso) }} dejará de ser el uso de la parcela después del día que escriba. Para pasar a otro
        uso, mejor use «Cambiar uso».
      </p>
      <CampoTexto v-model="cierre.hasta" etiqueta="Último día" tipo="date" requerido :error="errores.hasta" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cierre-uso" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
