<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import { sinPagar, type AjusteEditado } from '../../composables/cierres/edicion-de-cierre';
import type { AjusteDeRenta } from '../../servicios/cierres.api';

/**
 * Cuando la renta se calculó sobre un producto que no es el pactado: confirmarlo, o la salida si la empresa no lo
 * permite. Una vez confirmado el servidor deja de pedirlo, así que el interruptor se queda para poder quitarlo.
 */
const props = defineProps<{ ajuste: AjusteDeRenta }>();
const editado = defineModel<AjusteEditado>({ required: true });
const confirmable = computed(
  () => props.ajuste.articuloDistinto === 'por_confirmar' || editado.value.confirmar === true,
);
</script>

<template>
  <div
    v-if="ajuste.articuloDistinto === 'bloqueado' && !sinPagar(editado)"
    class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    role="alert"
  >
    <p>
      La empresa no permite pagar con {{ ajuste.articuloNombre }}. Para cerrar, corrija el producto del contrato o
      marque que esta renta no se paga.
    </p>
    <RouterLink
      v-permiso="'parcelas.contratos.editar'"
      class="mt-1 inline-block underline"
      :to="{ name: 'parcelas.contratos.editar', params: { contratoId: ajuste.contratoId } }"
    >
      Corregir el contrato en Parcelas
    </RouterLink>
  </div>
  <CampoInterruptor
    v-else-if="confirmable"
    :model-value="editado.confirmar === true"
    :etiqueta="`Confirmo que ahora se paga con ${ajuste.articuloNombre}`"
    descripcion="No es el producto pactado. Si no es lo que se entrega, anote 0 y diga por qué."
    @update:model-value="editado = { ...editado, confirmar: $event }"
  />
</template>
