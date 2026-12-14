<script setup lang="ts">
import { useId } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MOTIVOS_DE_NO_CARGA } from '../../composables/cargos/detalles-de-cargo';
import {
  montoFijo,
  sePuedeCargar,
  tieneCargoParcial,
  type DecisionDeCargo,
} from '../../composables/cargos/edicion-de-cargos';
import type { RenglonDePropuesta } from '../../servicios/cargos-de-depreciacion.api';

/** Un activo de la propuesta: se marca para cargar, y se puede cambiar el monto, el destino y el rubro. */
const props = defineProps<{ renglon: RenglonDePropuesta; rubros: OpcionDeRegistro[]; ciclos: OpcionDeRegistro[] }>();
const decision = defineModel<DecisionDeCargo>({ required: true });
const id = useId();
const motivo = () => (props.renglon.motivoDeNoCarga ? MOTIVOS_DE_NO_CARGA[props.renglon.motivoDeNoCarga] : null);
</script>

<template>
  <li
    class="rounded-lg border border-tierra-200 p-3 dark:border-tierra-700"
    :class="{ 'opacity-70': !sePuedeCargar(renglon) }"
  >
    <div class="flex items-start gap-3">
      <input
        :id="id"
        v-model="decision.incluir"
        type="checkbox"
        class="mt-1 size-5 shrink-0 accent-campo-600"
        :disabled="!sePuedeCargar(renglon)"
      />
      <label :for="id" class="min-w-0 flex-1 text-sm">
        <span class="block truncate font-medium">{{ renglon.activoCodigo }} · {{ renglon.activoDescripcion }}</span>
        <span class="block text-xs text-tierra-500">
          Depreció {{ formatearMonto(renglon.depreciacionDelMes) }} · ya cargado {{ formatearMonto(renglon.cargado) }} ·
          pendiente {{ formatearMonto(renglon.pendiente) }}
        </span>
      </label>
    </div>
    <p v-if="motivo()" class="mt-2 text-xs text-tierra-600 dark:text-tierra-300" role="note">{{ motivo() }}</p>
    <p v-else-if="tieneCargoParcial(renglon)" class="mt-2 text-xs text-amber-800 dark:text-amber-300" role="note">
      Ya tiene un cargo este mes. Para cargar el resto elija un destino distinto del que ya usó (si ya fue a la bolsa
      común, elija un ciclo).
    </p>
    <div v-if="!motivo() && decision.incluir" class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <CampoTexto
        v-model="decision.monto"
        etiqueta="Monto a cargar (Q)"
        modo-de-entrada="decimal"
        :solo-lectura="montoFijo(renglon)"
        :ayuda="montoFijo(renglon) ? 'Una plantación se carga completa.' : undefined"
      />
      <CampoSelector
        v-if="renglon.destino === 'bolsa'"
        v-model="decision.cicloId"
        etiqueta="Cargar a"
        :opciones="ciclos"
      />
      <p v-else class="self-end text-sm" role="note">
        Va a la campaña <strong>{{ renglon.cicloCodigo ?? 'abierta de la plantación' }}</strong>
      </p>
      <CampoSelector v-model="decision.rubroId" etiqueta="Rubro" :opciones="rubros" requerido />
    </div>
  </li>
</template>
