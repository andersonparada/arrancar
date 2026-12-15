<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeSaldo } from '../../composables/saldos-iniciales/edicion-de-saldo';
import CamposDeSaldoInicial from './CamposDeSaldoInicial.vue';

defineProps<{ errores: Record<string, string>; enviando: boolean; opcionesDePersonas: OpcionDeRegistro[] }>();
const emit = defineEmits<{ cerrar: []; guardar: [cargarOtra: boolean] }>();
const edicion = defineModel<EdicionDeSaldo>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir saldo inicial' : 'Cargar saldo inicial'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-saldo-inicial" @submit.prevent="emit('guardar', false)">
      <CamposDeSaldoInicial v-model="edicion" :errores="errores" :opciones-de-personas="opcionesDePersonas" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="!edicion.id" variante="secundario" :cargando="enviando" @click="emit('guardar', true)">
        Guardar y cargar otra
      </BotonBase>
      <BotonBase tipo="submit" form="form-saldo-inicial" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
