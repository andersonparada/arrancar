<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import { contactoDeSoporte, resolverRequisitos } from '../ayuda/ayuda-de-pantalla';
import type { AyudaDePantalla } from '../tipos';
import BotonBase from './BotonBase.vue';
import ContenidoDeAyuda from './ContenidoDeAyuda.vue';
import VentanaModal from './VentanaModal.vue';

/** Ventana «¿Cómo se usa?» de una pantalla; los enlaces de «Antes de empezar» salen según lo que el usuario puede. */
const props = defineProps<{ abierta: boolean; titulo: string; ayuda: AyudaDePantalla }>();
const emit = defineEmits<{ cerrar: [] }>();

const sesion = usarSesion();
const requisitos = computed(() => resolverRequisitos(props.ayuda.antes, sesion));
const contacto = computed(() => contactoDeSoporte(sesion.config<string>('core.ayuda.contacto_de_soporte', '')));
</script>

<template>
  <VentanaModal enfocar-titulo :abierta="abierta" :titulo="`Cómo se usa: ${titulo}`" @cerrar="emit('cerrar')">
    <ContenidoDeAyuda :ayuda="ayuda" :requisitos="requisitos" :contacto="contacto" />
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Entendido</BotonBase>
    </template>
  </VentanaModal>
</template>
