<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight } from 'lucide-vue-next';
import { RouterLink, useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { esRutaInterna } from '@/modulos/core/ayuda/ayuda-de-pantalla';

/** El enlace a donde se resuelve un hallazgo; solo se ofrece a quien puede abrir esa pantalla. */
const props = defineProps<{ texto: string; ruta: string }>();
const router = useRouter();
const sesion = usarSesion();
const visible = computed(() => {
  if (!esRutaInterna(props.ruta)) return false;
  const [destino] = router.resolve(props.ruta).matched.slice(-1);
  const permiso = destino?.meta.permiso as string | undefined;
  return destino !== undefined && (!permiso || sesion.puede(permiso));
});
</script>

<template>
  <RouterLink v-if="visible" :to="ruta" class="mt-1 inline-flex items-center gap-1.5 font-medium underline">
    {{ texto }}
    <ArrowRight class="size-4" aria-hidden="true" />
  </RouterLink>
</template>
