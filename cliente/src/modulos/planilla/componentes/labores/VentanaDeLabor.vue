<script setup lang="ts">
import { useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeLabor } from '../../composables/labores/edicion-de-labor';
import type { DestinoDeLabor } from '../../servicios/labores.tipos';
import type { PreguntaDeLaLabor } from '../../composables/labores/pregunta-de-trabajo';
import { VENTANAS_PLANILLA } from '../../textos';
import CamposDeLabor from './CamposDeLabor.vue';

defineProps<{
  destinos: { valor: DestinoDeLabor | null; texto: string }[];
  fuera: { valor: DestinoDeLabor; texto: string }[];
  pregunta: PreguntaDeLaLabor;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const edicion = defineModel<EdicionDeLabor | null>({ required: true });
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const formulario = useId();
const ventana = VENTANAS_PLANILLA.labores;
</script>

<template>
  <VentanaModal :abierta="!!edicion" :titulo="edicion?.id ? ventana.editar : ventana.nuevo" @cerrar="emit('cerrar')">
    <form v-if="edicion" :id="formulario" @submit.prevent="emit('guardar')">
      <CamposDeLabor v-model="edicion" :destinos="destinos" :fuera="fuera" :pregunta="pregunta" :errores="errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" :form="formulario" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
