<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeFaltantes } from '../../composables/inventarios/propuestas-de-inventario';

/** Dar de baja varios faltantes a la vez: lo que se escribe aquí vale para todos; cada baja lleva su acta. */
defineProps<{ cantidad: number; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeFaltantes>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Dar de baja ${cantidad} ${cantidad === 1 ? 'faltante' : 'faltantes'}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-de-faltantes" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
      <CampoTexto
        v-model="edicion.descripcion"
        etiqueta="Qué pasó con los bienes"
        multilinea
        requerido
        :longitud-maxima="500"
        contar
        :error="errores.descripcion"
      />
      <CampoTexto
        v-model="edicion.autorizadaPor"
        etiqueta="Quién autoriza"
        requerido
        :longitud-maxima="150"
        ayuda="Firma las actas."
        :error="errores.autorizadaPor"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-faltantes" variante="peligro" :cargando="enviando">Dar de baja</BotonBase>
    </template>
  </VentanaModal>
</template>
