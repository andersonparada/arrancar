<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import { fraseDeQuien } from '../ayuda/ayuda-de-pantalla';

/**
 * A quién pedir algo que el usuario no puede hacer. El contacto de soporte sale de la sesión
 * (`core.ayuda.contacto_de_soporte`) y se pinta solo con interpolación: nunca HTML ni enlace armado con él.
 */
const props = defineProps<{ quien: 'cuenta' | 'soporte' }>();
const sesion = usarSesion();
const frase = computed(() => fraseDeQuien(props.quien, sesion.config<string>('core.ayuda.contacto_de_soporte', '')));
</script>

<template>{{ frase }}</template>
