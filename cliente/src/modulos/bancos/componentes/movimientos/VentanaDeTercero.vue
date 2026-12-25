<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { ETIQUETA_DE_TERCERO, opcionesDeTercero } from '../../composables/comunes/tercero-del-movimiento';
import { usarTercerosDelMovimiento } from '../../composables/comunes/usar-terceros-del-movimiento';
import { documentoDeFila } from '../../composables/movimientos/fila-del-reporte';
import type { FilaDelReporte, Movimiento } from '../../servicios/movimientos.api';

/** Decir (o quitar) de quién es el dinero: de un movimiento, o de varios que todavía no lo dicen. */
const props = defineProps<{ candidatos: Movimiento[]; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
const elegidos = defineModel<string[]>('elegidos', { required: true });
const terceroId = defineModel<string | null>('terceroId', { required: true });
const { terceros } = usarTercerosDelMovimiento();
const uno = computed(() => (props.candidatos.length === 1 ? props.candidatos[0]! : null));
const opciones = computed(() =>
  opcionesDeTercero(terceros.value, { id: uno.value?.terceroId ?? null, nombre: uno.value?.terceroNombre ?? null }),
);
const sinCambios = computed(() => !elegidos.value.length || terceroId.value === (uno.value?.terceroId ?? null));
const texto = (movimiento: Movimiento): string =>
  `${documentoDeFila(movimiento as FilaDelReporte).titulo} del ${formatearFecha(movimiento.fecha)} por ${formatearMonto(movimiento.monto, movimiento.moneda)}`;
</script>

<template>
  <VentanaModal :abierta="candidatos.length > 0" titulo="De quién es el dinero" @cerrar="emit('cerrar')">
    <form id="form-tercero" class="space-y-4" @submit.prevent="emit('confirmar')">
      <p v-if="uno" class="rounded-lg bg-tierra-50 px-3 py-2 text-sm dark:bg-tierra-900/50">{{ texto(uno) }}</p>
      <fieldset v-else class="max-h-64 space-y-2 overflow-y-auto">
        <legend class="mb-2 text-sm font-medium">Marque los movimientos que son de la misma persona</legend>
        <label v-for="movimiento in candidatos" :key="movimiento.id" class="flex items-start gap-2 text-sm">
          <input v-model="elegidos" type="checkbox" :value="movimiento.id" class="mt-1" />
          <span>
            {{ texto(movimiento) }}
            <span class="block text-xs text-tierra-500">{{ movimiento.beneficiario }}</span>
          </span>
        </label>
      </fieldset>
      <CampoSelector
        v-model="terceroId"
        :etiqueta="ETIQUETA_DE_TERCERO"
        :opciones="opciones"
        :error="errores.terceroId"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-tercero" :deshabilitado="sinCambios" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
