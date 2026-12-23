<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { pideRegistrarElRegimen } from '../../composables/castigos/edicion-de-castigo';

/** Si el aviso manda a registrar el régimen y el usuario puede editar la empresa, el enlace lo lleva. */
const props = defineProps<{ avisos: string[] }>();
const sesion = usarSesion();
const visible = computed(() => pideRegistrarElRegimen(props.avisos) && sesion.puede('empresas.editar'));
</script>

<template>
  <RouterLink
    v-if="visible"
    :to="{ name: 'empresas.ficha', params: { empresaId: sesion.empresa?.id ?? '' } }"
    class="inline-block rounded text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
  >
    Registrar el régimen en los datos de la empresa
  </RouterLink>
</template>
