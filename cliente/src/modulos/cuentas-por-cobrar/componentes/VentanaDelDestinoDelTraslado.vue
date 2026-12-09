<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Movimiento, Turno } from '../servicios/tipos-de-caja';

/** Aceptar un traslado: elegir el turno abierto donde entra el dinero. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  movimiento: Movimiento | null;
  turnos: readonly Turno[];
  errores: Record<string, string>;
}>();
const edicion = defineModel<{ turnoDestinoId: string | null }>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();

const opciones = computed(() =>
  opcionesDeRegistros(
    [...props.turnos],
    (turno) => `${turno.cajaNombre} · turno ${turno.numero} (${turno.responsable})`,
    true,
  ),
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Aceptar el traslado" @cerrar="emit('cerrar')">
    <form id="form-de-traslado" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p v-if="movimiento" class="text-sm" role="note">
        Entran {{ formatearMonto(movimiento.monto) }} al turno que elija; el traslado deja de estar en tránsito.
      </p>
      <p v-if="!turnos.length" class="text-sm text-red-700 dark:text-red-400" role="alert">
        No hay otra caja con un turno abierto. Abra el turno de la caja que recibe el dinero y vuelva a intentar.
      </p>
      <CampoSelector
        v-model="edicion.turnoDestinoId"
        etiqueta="Turno que recibe el dinero"
        :opciones="opciones"
        requerido
        :error="errores.turnoDestinoId"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-traslado" :cargando="enviando" :deshabilitado="!turnos.length">
        Aceptar traslado
      </BotonBase>
    </template>
  </VentanaModal>
</template>
