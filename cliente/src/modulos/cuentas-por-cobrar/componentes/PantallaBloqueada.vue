<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Lock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/**
 * El mostrador bloqueado por inactividad: tapa la venta en curso (no se pierde). Para seguir, la misma persona escribe su
 * contraseña; si es otra, escribe su usuario y contraseña y empieza con una venta nueva, para que cada venta quede a
 * nombre de quien la hizo.
 */
const props = defineProps<{ usuarioActual: string; entrando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ entrar: [usuario: string, contrasena: string] }>();

const formulario = ref<HTMLFormElement | null>(null);
const otraPersona = ref(false);
const usuario = ref('');
const contrasena = ref('');
const usuarioAUsar = computed(() => (otraPersona.value ? usuario.value : props.usuarioActual));

onMounted(() => formulario.value?.querySelector('input')?.focus());

function entrar(): void {
  emit('entrar', usuarioAUsar.value, contrasena.value);
  contrasena.value = '';
}
</script>

<template>
  <div
    class="fixed inset-0 z-[80] flex items-center justify-center bg-tierra-900/95 p-4 print:hidden"
    data-pantalla-bloqueada
    role="dialog"
    aria-modal="true"
    aria-label="Mostrador bloqueado"
  >
    <form
      ref="formulario"
      class="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-tierra-900 dark:ring-1 dark:ring-tierra-700"
      autocomplete="off"
      @submit.prevent="entrar"
    >
      <div class="flex items-center gap-3">
        <Lock class="size-8 text-campo-700 dark:text-campo-300" aria-hidden="true" />
        <div>
          <h2 class="text-lg font-semibold">Mostrador bloqueado</h2>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">Por inactividad. La venta sigue guardada.</p>
        </div>
      </div>
      <CampoTexto v-if="otraPersona" v-model="usuario" etiqueta="Usuario" sin-correccion requerido />
      <p v-else class="text-sm">
        Entra como <strong>{{ usuarioActual }}</strong
        >.
      </p>
      <CampoTexto
        v-model="contrasena"
        etiqueta="Contraseña"
        tipo="password"
        :error="errores.contrasena"
        autocompletar="current-password"
        requerido
      />
      <BotonBase tipo="submit" class="w-full py-3" :cargando="entrando">Continuar</BotonBase>
      <button
        type="button"
        class="w-full text-center text-sm font-medium text-campo-800 underline dark:text-campo-300"
        @click="otraPersona = !otraPersona"
      >
        {{ otraPersona ? `Soy ${usuarioActual}` : 'Cambiar de usuario' }}
      </button>
    </form>
  </div>
</template>
