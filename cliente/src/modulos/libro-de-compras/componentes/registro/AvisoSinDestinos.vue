<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import FraseDeQuien from '@/modulos/core/componentes/FraseDeQuien.vue';
import { FORMULARIO_DE_DOCUMENTO as textos } from '../../textos-del-registro';

/** Nada recibe facturas: no se pueden registrar. Lo registrado se sigue viendo; soporte tiene además el enlace. */
const esSuperacceso = usarSesion().esSuperacceso;
</script>

<template>
  <p
    class="mb-4 flex gap-2 rounded-2xl bg-trigo-300/40 p-4 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300"
    role="status"
  >
    <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <span>
      {{ textos.sinDestinos }} <FraseDeQuien quien="soporte" />
      <RouterLink v-if="esSuperacceso" class="ml-1 font-medium underline" to="/configuracion">
        Ir a Configuración
      </RouterLink>
    </span>
  </p>
</template>
