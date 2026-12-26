<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  DIAS_DE_LA_SEMANA,
  opcionesDeModo,
  type EdicionDeHorario,
} from '../../composables/horarios/textos-del-horario';

defineProps<{ deCuadrilla: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeHorario | null>({ required: true });
const dias = DIAS_DE_LA_SEMANA.map((texto, i) => ({ valor: i + 1, texto }));
</script>

<template>
  <VentanaModal :abierta="edicion !== null" titulo="Fijar horario" @cerrar="emit('cerrar')">
    <form v-if="edicion" id="form-horario" class="space-y-3" @submit.prevent="emit('guardar')">
      <CampoSelector v-model="edicion.diaDeLaSemana" etiqueta="Día" requerido :opciones="dias" />
      <CampoSelector
        v-model="edicion.modo"
        etiqueta="Cómo se trabaja ese día"
        requerido
        :opciones="opcionesDeModo(deCuadrilla)"
        ayuda="Si ese día no se trabaja, no se fija aquí: cambie en Configuración los días de la semana del séptimo."
        :error="errores.modo"
      />
      <CampoTexto
        v-if="edicion.modo === 'corto'"
        v-model="edicion.horas"
        etiqueta="Horas de ese día"
        modo-de-entrada="decimal"
        requerido
        ayuda="Se pagan como el día completo."
        :error="errores.horas"
      />
      <CampoTexto v-model="edicion.vigenteDesde" etiqueta="Desde" tipo="date" requerido :error="errores.vigenteDesde" />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        :longitud-maxima="300"
        ayuda="Al menos 10 letras."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-horario" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
