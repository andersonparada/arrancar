<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';
import type { EdicionDeSaldoInicial } from '../../composables/saldos-iniciales/edicion-de-saldo-inicial';
import CamposDeSaldoInicial from './CamposDeSaldoInicial.vue';

/** Agregar o corregir un saldo inicial. */
defineProps<{
  abierta: boolean;
  errores: Record<string, string>;
  enviando: boolean;
  clientes: OpcionBuscable<string | null>[];
  claseSugerida?: ClaseDeRecibo | null;
}>();
const edicion = defineModel<EdicionDeSaldoInicial>({ required: true });
const emit = defineEmits<{ guardar: [agregarOtro: boolean]; cerrar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="abierta"
    :titulo="edicion.id ? 'Corregir saldo inicial' : 'Agregar saldo inicial'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-de-saldo-inicial" novalidate @submit.prevent="emit('guardar', false)">
      <CamposDeSaldoInicial v-model="edicion" :errores="errores" :clientes="clientes" :clase-sugerida="claseSugerida" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="!edicion.id" variante="secundario" :cargando="enviando" @click="emit('guardar', true)">
        Guardar y agregar otro
      </BotonBase>
      <BotonBase tipo="submit" form="form-de-saldo-inicial" :cargando="enviando">
        {{ edicion.id ? 'Guardar corrección' : 'Guardar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
