<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDePrecio } from '../../composables/por-facturar/edicion-de-precio';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';

defineProps<{ abierta: boolean; errores: Record<string, string>; enviando: boolean }>();
const precios = defineModel<EdicionDePrecio[]>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Completar el precio" @cerrar="emit('cerrar')">
    <form id="form-de-precio" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <fieldset v-for="precio in precios" :key="precio.orden" class="space-y-2">
        <legend class="text-sm font-medium">{{ precio.nombre }}</legend>
        <CampoTexto
          v-model="precio.monto"
          etiqueta="Total de la línea (Q)"
          modo-de-entrada="decimal"
          :error="errores[String(precio.orden)]"
        />
        <label class="flex min-h-11 items-center gap-2 text-sm">
          <input v-model="precio.precioConIva" type="checkbox" class="size-5" />
          El precio incluye IVA
        </label>
      </fieldset>
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-precio" :cargando="enviando">Anotar el precio</BotonBase>
    </template>
  </VentanaModal>
</template>
