<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  consecuencia,
  mesesParaMover,
  opcionesDeAccion,
  resumenDeMarca,
  type EdicionDeMarca,
} from '../../composables/dinero/marca';

const props = defineProps<{ hoy: string; conVentas: boolean; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeMarca>({ required: true });
const pendiente = computed(() => edicion.value.pendiente);
const meses = computed(() => (pendiente.value ? mesesParaMover(props.hoy, pendiente.value.mes) : []));
</script>

<template>
  <VentanaModal :abierta="!!pendiente" titulo="¿Qué pasó con esto?" @cerrar="emit('cerrar')">
    <form v-if="pendiente" id="form-marca" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        <strong>{{ pendiente.rubro }}</strong
        >, {{ formatearMes(pendiente.mes) }}: {{ formatearMonto(pendiente.monto) }}.
      </p>
      <CampoSelector
        v-model="edicion.accion"
        etiqueta="Qué pasó"
        :opciones="opcionesDeAccion(pendiente.sentido === 'entra')"
      />
      <CampoSelector v-if="edicion.accion === 'mover'" v-model="edicion.mesNuevo" etiqueta="Mes" :opciones="meses" />
      <CampoTexto
        v-model="edicion.monto"
        :etiqueta="pendiente.monto === pendiente.sinIva ? 'Monto (Q)' : 'Monto sin IVA (Q)'"
        modo-de-entrada="decimal"
        requerido
        ayuda="Puede ser una parte."
        :error="errores.monto"
      />
      <div role="status" class="space-y-1 text-sm">
        <p v-for="linea in consecuencia(edicion, conVentas)" :key="linea">{{ linea }}</p>
        <p class="font-medium">{{ resumenDeMarca(edicion) }}.</p>
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-marca" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
