<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_IMPUESTO } from '../../composables/dinero/textos-de-dinero';
import type { EdicionDeImpuesto } from '../../composables/dinero/usar-impuesto';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: []; volver: [] }>();
const edicion = defineModel<EdicionDeImpuesto>({ required: true });
</script>

<template>
  <VentanaModal :abierta="!!edicion.impuesto" titulo="Cambiar el impuesto" @cerrar="emit('cerrar')">
    <form v-if="edicion.impuesto" id="form-impuesto" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        <strong>{{ NOMBRES_DE_IMPUESTO[edicion.impuesto.clase] }}</strong> que se paga en
        {{ formatearMes(edicion.mes) }}.
        <template v-if="edicion.impuesto.calculado !== null">
          Calculado: {{ formatearMonto(edicion.impuesto.calculado) }}.
        </template>
      </p>
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Lo que va a pagar (Q)"
        modo-de-entrada="decimal"
        requerido
        ayuda="Ponga 0 si ya lo pagó."
        :error="errores.monto"
      />
      <CampoTexto v-model="edicion.motivo" etiqueta="Motivo" :longitud-maxima="300" :error="errores.motivo" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="edicion.impuesto?.ajustado" variante="secundario" :cargando="enviando" @click="emit('volver')">
        Volver al calculado
      </BotonBase>
      <BotonBase tipo="submit" form="form-impuesto" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
