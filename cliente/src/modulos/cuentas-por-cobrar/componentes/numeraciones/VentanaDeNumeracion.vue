<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { EdicionDeNumeracion } from '../../composables/numeraciones/edicion-de-numeracion';
import CamposDeNumeracion from './CamposDeNumeracion.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  opcionesDeForma: OpcionBuscable<string | null>[];
  opcionesDeCaja: OpcionBuscable<string | null>[];
  hayCajas: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeNumeracion>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar numeración' : 'Nueva numeración'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-numeracion" @submit.prevent="emit('guardar')">
      <CamposDeNumeracion
        v-model="edicion"
        :errores="errores"
        :opciones-de-forma="opcionesDeForma"
        :opciones-de-caja="opcionesDeCaja"
        :hay-cajas="hayCajas"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-numeracion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
