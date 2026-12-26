<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import {
  admiteAnticipo,
  admitePedido,
  condicionesDisponibles,
  NOMBRES_DE_CONDICION,
  type EleccionDeCondicion,
  type PermisosDeVenta,
} from '../../composables/ventas/condicion-de-venta';
import { LOTES_AL_ENTREGAR } from '../../composables/lotes-en-pantalla';
import type { CondicionDeVenta } from '../../servicios/ventas.api';
import FormaSinCredito from './FormaSinCredito.vue';

/** Contado, crédito o mixto, y si es un pedido que se entrega después. Solo ofrece lo que se permite. */
const props = defineProps<{ permisos: PermisosDeVenta; conLotes?: boolean }>();
const eleccion = defineModel<EleccionDeCondicion>({ required: true });
const condiciones = computed(() => condicionesDisponibles(props.permisos));

const elegir = (condicion: CondicionDeVenta): void => {
  const esPedido = eleccion.value.esPedido && admitePedido(props.permisos, condicion);
  eleccion.value = { condicion, esPedido, dejaAnticipo: false };
};
const cambiarPedido = (esPedido: boolean): void =>
  void (eleccion.value = { ...eleccion.value, esPedido, dejaAnticipo: false });
const cambiarAnticipo = (dejaAnticipo: boolean): void => void (eleccion.value = { ...eleccion.value, dejaAnticipo });
</script>

<template>
  <div class="space-y-2">
    <fieldset v-if="condiciones.length > 1">
      <legend class="mb-1 text-sm font-medium">Cómo paga</legend>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="condicion in condiciones"
          :key="condicion"
          class="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm ring-1 ring-tierra-200 has-checked:bg-campo-100 has-checked:ring-campo-600 has-focus-visible:ring-2 dark:ring-tierra-700 dark:has-checked:bg-campo-900"
        >
          <input
            type="radio"
            name="condicion-de-venta"
            :value="condicion"
            :checked="eleccion.condicion === condicion"
            @change="elegir(condicion)"
          />
          {{ NOMBRES_DE_CONDICION[condicion] }}
        </label>
      </div>
    </fieldset>
    <FormaSinCredito v-if="permisos.formaSinCredito" :nombre="permisos.formaSinCredito" />
    <CampoInterruptor
      v-if="admitePedido(permisos, eleccion.condicion)"
      :model-value="eleccion.esPedido"
      etiqueta="Es un pedido: se entrega después"
      @update:model-value="cambiarPedido(Boolean($event))"
    />
    <p v-if="conLotes && eleccion.esPedido" role="status" class="text-sm">{{ LOTES_AL_ENTREGAR }}</p>
    <CampoInterruptor
      v-if="eleccion.esPedido && eleccion.condicion === 'contado' && admiteAnticipo(permisos)"
      :model-value="eleccion.dejaAnticipo"
      etiqueta="El cliente deja un anticipo hoy"
      @update:model-value="cambiarAnticipo(Boolean($event))"
    />
  </div>
</template>
