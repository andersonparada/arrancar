<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { ListChecks } from 'lucide-vue-next';
import { modulosCliente } from '@/modulos/indice';
import { usarGuiaDeInicio } from '../almacenes/guia-de-inicio';
import { usarSesion } from '../almacenes/sesion';
import { hayPasosPosibles } from '../ayuda/juntar-pasos';

/** «Guía de inicio» en el pie del menú: vuelve a mostrar la guía de Primeros pasos y lleva a Inicio. */
const sesion = usarSesion();
const guia = usarGuiaDeInicio();
const router = useRouter();
/** En el celular, estando ya en Inicio la ruta no cambia: el menú se entera por aquí para cerrarse. */
const emit = defineEmits<{ abierta: [] }>();

const visible = computed(
  () => sesion.config('core.ayuda.mostrar_primeros_pasos', true) === true && hayPasosPosibles(modulosCliente, sesion),
);

async function abrir(): Promise<void> {
  guia.abrir();
  await router.push('/');
  emit('abierta');
  globalThis.scrollTo?.(0, 0);
}
</script>

<template>
  <button
    v-if="visible"
    type="button"
    class="mx-4 mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-marca-texto/85 hover:bg-marca-texto/10 hover:text-marca-texto"
    @click="abrir"
  >
    <ListChecks class="size-5" aria-hidden="true" />
    Guía de inicio
  </button>
</template>
