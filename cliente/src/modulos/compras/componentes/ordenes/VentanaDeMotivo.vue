<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { PeticionDeMotivo } from '../../composables/ordenes/usar-ficha-de-orden';

const props = defineProps<{ pedido: PeticionDeMotivo | null; enviando: boolean; error?: string }>();
const emit = defineEmits<{ guardar: [string]; cerrar: [] }>();
const motivo = ref('');

const TEXTOS = {
  cerrar: { titulo: 'Cerrar la orden', efecto: 'Ya no se espera nada más de esta orden.', boton: 'Cerrar la orden' },
  anular: {
    titulo: 'Anular la orden',
    efecto: 'La orden deja de valer. Avísele al proveedor.',
    boton: 'Anular la orden',
  },
  cerrarLinea: { titulo: 'Ya no se espera el resto', boton: 'Dejar de esperarlo' },
};

const textos = computed(() => {
  const pedido = props.pedido;
  if (pedido?.accion !== 'cerrarLinea') return TEXTOS[pedido?.accion ?? 'anular'];
  return { ...TEXTOS.cerrarLinea, efecto: `No se espera nada más de «${pedido.linea.descripcion}».` };
});
watch(
  () => props.pedido,
  () => (motivo.value = ''),
);
</script>

<template>
  <VentanaModal :abierta="pedido !== null" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form id="motivo-de-la-orden" class="flex flex-col gap-3" @submit.prevent="emit('guardar', motivo)">
      <p class="text-sm">{{ textos.efecto }}</p>
      <CampoTexto v-model="motivo" etiqueta="Motivo" requerido :longitud-maxima="300" :error="error" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver</BotonBase>
      <BotonBase
        variante="peligro"
        tipo="submit"
        form="motivo-de-la-orden"
        :cargando="enviando"
        :deshabilitado="!motivo.trim()"
      >
        {{ textos.boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
