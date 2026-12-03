<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { DescuentoEnEdicion, LineaDelCarrito } from '../composables/edicion-de-venta';

/**
 * El descuento de una línea, en monto o en porcentaje. No dice cuánto se puede dar: si pasa del tope sin permiso, al
 * cobrar el servidor pide la autorización de un encargado.
 */
const props = defineProps<{ linea: LineaDelCarrito | null }>();
const emit = defineEmits<{ guardar: [descuento: DescuentoEnEdicion | null]; cerrar: [] }>();

const tipo = ref<DescuentoEnEdicion['tipo']>('porcentaje');
const valor = ref('');
const TIPOS = [
  { valor: 'porcentaje', texto: 'Porcentaje (%)' },
  { valor: 'monto', texto: 'Monto (Q)' },
];

watch(
  () => props.linea,
  (linea) => {
    tipo.value = linea?.descuento?.tipo ?? 'porcentaje';
    valor.value = linea?.descuento?.valor ?? '';
  },
);

function guardar(): void {
  emit('guardar', valor.value.trim() ? { tipo: tipo.value, valor: valor.value.trim() } : null);
}
</script>

<template>
  <VentanaModal :abierta="!!linea" :titulo="`Descuento de ${linea?.nombre ?? ''}`" encima @cerrar="emit('cerrar')">
    <form id="formulario-de-descuento" class="space-y-4" @submit.prevent="guardar">
      <CampoSelector v-model="tipo" etiqueta="Tipo de descuento" :opciones="TIPOS" requerido />
      <CampoTexto
        v-model="valor"
        etiqueta="Cuánto"
        modo-de-entrada="decimal"
        :ayuda="tipo === 'porcentaje' ? 'Ejemplo: 10 para el diez por ciento.' : 'Ejemplo: 5 para cinco quetzales.'"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">Déjelo vacío para quitar el descuento.</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-descuento">Aplicar</BotonBase>
    </template>
  </VentanaModal>
</template>
