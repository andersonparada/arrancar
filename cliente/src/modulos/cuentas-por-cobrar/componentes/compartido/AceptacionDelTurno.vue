<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** Quien responde por el turno de donde sale el dinero lo acepta con su usuario y contraseña. */
defineProps<{ responsable: string; de?: 'anulación' | 'devolución' }>();
const usuario = defineModel<string>('usuario', { required: true });
const contrasena = defineModel<string>('contrasena', { required: true });
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-medium">
      El dinero sale del turno de {{ responsable }}: esa persona debe aceptarlo. Déjelo vacío solo si es quien autoriza
      la {{ de ?? 'anulación' }}.
    </legend>
    <CampoTexto
      v-model="usuario"
      etiqueta="Usuario de quien responde por el turno"
      autocompletar="off"
      sin-correccion
    />
    <CampoTexto v-model="contrasena" etiqueta="Contraseña del turno" tipo="password" autocompletar="off" />
  </fieldset>
</template>
