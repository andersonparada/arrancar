<script setup lang="ts">
import type { Usuario } from '../../servicios/usuarios.api';
import { nombreCompleto } from '../../composables/usuarios/edicion-de-usuario';
import { accionesSobreUsuario, type AltaParaSoporte } from '../../composables/usuarios/lo-que-puede-soporte';
import TarjetaDeUsuario from './TarjetaDeUsuario.vue';

defineProps<{ usuarios: Usuario[]; alta: AltaParaSoporte | null; yoId: string | undefined }>();
const emit = defineEmits<{ editar: [Usuario]; permisos: [Usuario]; cambiarContrasena: [Usuario] }>();
</script>

<template>
  <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
    <li v-for="usuario in usuarios" :key="usuario.id">
      <TarjetaDeUsuario
        :usuario="usuario"
        :nombre="nombreCompleto(usuario)"
        :es-el-mismo="usuario.id === yoId"
        :acciones="accionesSobreUsuario(alta, usuario.id, usuario.id === yoId)"
        @editar="emit('editar', usuario)"
        @permisos="emit('permisos', usuario)"
        @cambiar-contrasena="emit('cambiarContrasena', usuario)"
      />
    </li>
  </ul>
</template>
