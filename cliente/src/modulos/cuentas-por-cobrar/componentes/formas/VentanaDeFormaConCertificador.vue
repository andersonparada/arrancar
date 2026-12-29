<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeFormaConCertificador } from '../../composables/formas/edicion-de-forma-con-certificador';
import type { ReferenciasDeForma } from '../../composables/formas/detalles-de-forma-con-certificador';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';
import CamposDeFormaConCertificador from './CamposDeFormaConCertificador.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  referencias: ReferenciasDeForma;
  cajas: ItemMarcable[] | null;
  usuarios: ItemMarcable[] | null;
}>();
const edicion = defineModel<EdicionDeFormaConCertificador>({ required: true });
defineEmits<{ guardar: []; cerrar: [] }>();
const titulo = computed(() =>
  edicion.value.id ? 'Editar forma con factura electrónica' : 'Nueva forma con factura electrónica',
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="$emit('cerrar')">
    <form id="formulario-de-forma-fel" novalidate @submit.prevent="$emit('guardar')">
      <CamposDeFormaConCertificador
        v-model="edicion"
        :errores="errores"
        :referencias="referencias"
        :cajas="cajas"
        :usuarios="usuarios"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="$emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-forma-fel" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
