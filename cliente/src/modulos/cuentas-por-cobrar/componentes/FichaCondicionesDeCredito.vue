<script setup lang="ts">
import { computed } from 'vue';
import { Pencil, ScrollText } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { detallesDeCondiciones } from '../composables/condiciones-de-credito';
import { usarCondicionesDeCredito } from '../composables/usar-condiciones-de-credito';
import VentanaDeCondiciones from './VentanaDeCondiciones.vue';

/**
 * El crédito del cliente con la empresa activa: días, límite, cambiarlos y el acceso a su estado de cuenta. Se usa en la
 * ficha del cliente y en su formulario (se guardan aparte, con su propio botón).
 */
const props = defineProps<{ registroId: string }>();
const condiciones = usarCondicionesDeCredito(() => props.registroId);
const datos = condiciones.datos;
const detalles = computed(() => (datos.value ? detallesDeCondiciones(datos.value) : []));
</script>

<template>
  <p v-if="condiciones.cargando.value && !datos" class="text-sm text-tierra-500" role="status">
    Cargando condiciones de crédito…
  </p>
  <div v-else-if="condiciones.fallo.value" class="space-y-2" role="alert">
    <p class="text-sm text-red-700 dark:text-red-400">No se pudieron cargar las condiciones de crédito del cliente.</p>
    <BotonBase variante="secundario" pequeno @click="condiciones.cargar">Reintentar</BotonBase>
  </div>
  <template v-else-if="datos">
    <DatosDelRegistro :detalles="detalles" />
    <div class="mt-3 flex flex-wrap gap-2">
      <BotonBase
        v-permiso="'cuentas-por-cobrar.condiciones-de-credito.editar'"
        variante="secundario"
        pequeno
        :icono="Pencil"
        @click="condiciones.abrir"
      >
        Cambiar condiciones
      </BotonBase>
      <RouterLink
        v-permiso="'cuentas-por-cobrar.documentos.ver'"
        :to="{ name: 'cuentas-por-cobrar.estado-de-cuenta', params: { clienteId: registroId } }"
        class="inline-flex items-center gap-1.5 rounded px-1 text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
      >
        <ScrollText class="size-4" aria-hidden="true" />
        Estado de cuenta
      </RouterLink>
    </div>
    <VentanaDeCondiciones
      v-model="condiciones.edicion"
      :meses-por-omision="datos.mesesPorOmision"
      :errores="condiciones.errores.value"
      :enviando="condiciones.enviando.value"
      @cerrar="condiciones.cerrar"
      @guardar="condiciones.guardar"
    />
  </template>
</template>
