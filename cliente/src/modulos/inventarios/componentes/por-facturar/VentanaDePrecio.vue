<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDePrecio } from '../../composables/por-facturar/edicion-de-precio';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import PrecioDelRenglon from './PrecioDelRenglon.vue';

defineProps<{
  abierta: boolean;
  combustibles: OpcionDeRegistro[];
  errores: Record<string, string>;
  enviando: boolean;
}>();
const precios = defineModel<EdicionDePrecio[]>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Completar el precio" @cerrar="emit('cerrar')">
    <form id="form-de-precio" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">Con el precio de todas las líneas, lo anotado entra a la bodega con su fecha.</p>
      <fieldset v-for="(precio, indice) in precios" :key="precio.orden" class="space-y-2">
        <legend class="text-sm font-semibold">{{ precio.nombre }}</legend>
        <PrecioDelRenglon
          v-model="precios[indice]!"
          :combustibles="combustibles"
          :error-de-monto="errores[`${precio.orden}.monto`]"
          :error-de-galones="errores[`${precio.orden}.galones`]"
        />
      </fieldset>
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-precio" :cargando="enviando">Anotar el precio</BotonBase>
    </template>
  </VentanaModal>
</template>
