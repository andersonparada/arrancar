<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import { ayudaSegunModulos, resolverRequisitos } from '../ayuda/ayuda-de-pantalla';
import type { AyudaDePantalla } from '../tipos';
import BotonBase from './BotonBase.vue';
import ContenidoDeAyuda from './ContenidoDeAyuda.vue';
import VentanaModal from './VentanaModal.vue';

/** Ventana «¿Cómo se usa?» de una pantalla: enlaces según lo que el usuario puede y sin lo de módulos apagados. */
const props = defineProps<{ abierta: boolean; titulo: string; ayuda: AyudaDePantalla }>();
const emit = defineEmits<{ cerrar: [] }>();

const sesion = usarSesion();
const requisitos = computed(() => resolverRequisitos(props.ayuda.antes, sesion));
const visible = computed(() => ayudaSegunModulos(props.ayuda, (clave) => sesion.moduloActivo(clave)));
</script>

<template>
  <VentanaModal enfocar-titulo :abierta="abierta" :titulo="`Cómo se usa: ${titulo}`" @cerrar="emit('cerrar')">
    <ContenidoDeAyuda :ayuda="visible" :requisitos="requisitos" @navegar="emit('cerrar')" />
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
