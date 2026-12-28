<script setup lang="ts">
import { KeyRound } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { AYUDA_CORE } from '../ayuda';
import BotonBase from '../componentes/BotonBase.vue';
import CampoTexto from '../componentes/CampoTexto.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import { usarContrasenaObligatoria } from '../composables/usuarios/usar-contrasena-obligatoria';
import { VENTANAS_CORE } from '../textos';

const router = useRouter();
const { cambio, enviando, errores, guardar, salir, esCuentaNueva, otrasEmpresas, seguirEn } = usarContrasenaObligatoria(
  () => router.push({ name: 'iniciar-sesion' }),
  () => router.push({ name: 'inicio' }),
);
</script>

<template>
  <main class="flex min-h-dvh items-center justify-center bg-linear-to-b from-marca to-marca-oscuro px-4 py-10">
    <form
      class="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-tierra-900"
      @submit.prevent="guardar"
    >
      <EncabezadoPagina
        :titulo="VENTANAS_CORE.cambiarContrasena.titulo"
        :descripcion="
          esCuentaNueva
            ? VENTANAS_CORE.cambiarContrasena.descripcionDeCuentaNueva
            : VENTANAS_CORE.cambiarContrasena.descripcion
        "
        :ayuda="AYUDA_CORE.contrasenaObligatoria"
      />
      <CampoTexto
        v-model="cambio.contrasenaActual"
        :etiqueta="esCuentaNueva ? 'Contraseña actual' : 'Contraseña que le dieron'"
        tipo="password"
        autocompletar="current-password"
        requerido
        :error="errores.contrasenaActual"
      />
      <CampoTexto
        v-model="cambio.contrasena"
        etiqueta="Nueva contraseña"
        tipo="password"
        autocompletar="new-password"
        requerido
        :error="errores.contrasena"
      />
      <BotonBase tipo="submit" :cargando="enviando" :icono="KeyRound" class="w-full">
        Cambiar y volver a entrar
      </BotonBase>
      <BotonBase
        v-for="empresa in otrasEmpresas"
        :key="empresa.id"
        variante="secundario"
        class="w-full"
        @click="seguirEn(empresa.id)"
      >
        Seguir en {{ empresa.nombre }}
      </BotonBase>
      <BotonBase variante="secundario" class="w-full" @click="salir">Salir</BotonBase>
    </form>
  </main>
</template>
