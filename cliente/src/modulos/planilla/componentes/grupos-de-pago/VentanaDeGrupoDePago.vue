<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeGrupoDePago } from '../../composables/grupos-de-pago/edicion-de-grupo-de-pago';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import CamposDeGrupoDePago from './CamposDeGrupoDePago.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  localidades: LocalidadParaElegir[];
  puedeElegirLocalidad: boolean;
  diasDeLaSemana: number;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeGrupoDePago>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Editar grupo de pago' : 'Nuevo grupo de pago'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-grupo-de-pago" @submit.prevent="emit('guardar')">
      <CamposDeGrupoDePago
        v-model="edicion"
        :errores="errores"
        :localidades="localidades"
        :puede-elegir-localidad="puedeElegirLocalidad"
        :dias-de-la-semana="diasDeLaSemana"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-grupo-de-pago" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
