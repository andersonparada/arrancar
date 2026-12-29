<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeConexion } from '../composables/edicion-de-conexion';
import type { Certificador } from '../servicios/conexiones.api';

defineProps<{ certificador: Certificador | undefined; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeConexion>({ required: true });
</script>

<template>
  <div class="flex flex-col gap-4">
    <CampoTexto
      v-for="campo in certificador?.credenciales ?? []"
      :key="campo.campo"
      v-model="edicion.credenciales[campo.campo]"
      :etiqueta="campo.etiqueta"
      :ayuda="campo.ayuda"
      :tipo="campo.secreto ? 'password' : 'text'"
      autocompletar="off"
      sin-correccion
    />
    <p class="text-sm text-tierra-500">Lo que deje vacío conserva lo ya guardado.</p>
    <CampoTexto
      v-model="edicion.contrasena"
      etiqueta="Su contraseña de esta aplicación"
      ayuda="Se pide para cambiar las credenciales."
      tipo="password"
      autocompletar="current-password"
      :error="errores.contrasena"
    />
  </div>
</template>
