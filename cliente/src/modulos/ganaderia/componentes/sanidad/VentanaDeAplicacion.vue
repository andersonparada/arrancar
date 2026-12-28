<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAplicacion } from '../../composables/sanidad/edicion-de-aplicacion';
import type { ReferenciasDeDescarga } from '../../composables/descarga/usar-referencias-de-descarga';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import CamposDeAplicacion from './CamposDeAplicacion.vue';

/** Aplicar un producto a un animal desde su ficha. El retiro lo calcula el servidor con los días de abajo. */
defineProps<{
  productos: ProductoParaAplicar[];
  referencias: ReferenciasDeDescarga;
  errores: Record<string, string>;
  enviando: boolean;
  conEtiqueta?: boolean;
  sinLeche?: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAplicacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Aplicar un producto" @cerrar="emit('cerrar')">
    <form id="form-aplicacion" @submit.prevent="emit('guardar')">
      <CamposDeAplicacion
        v-model="edicion"
        :productos="productos"
        :referencias="referencias"
        :errores="errores"
        :con-etiqueta="conEtiqueta"
        :sin-leche="sinLeche"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-aplicacion" :cargando="enviando">Registrar aplicación</BotonBase>
    </template>
  </VentanaModal>
</template>
