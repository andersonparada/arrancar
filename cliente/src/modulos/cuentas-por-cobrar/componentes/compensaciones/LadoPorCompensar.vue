<script setup lang="ts">
import { useId } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Montos, RenglonPorElegir } from '../../composables/compensaciones/edicion-de-compensacion';
import { montoEscrito } from '../../composables/monto-escrito';

/** Los documentos de un lado, del más viejo al más nuevo, con cuánto de cada uno entra. */
const props = defineProps<{
  titulo: string;
  renglones: RenglonPorElegir[];
  lado: string;
  total: string;
  errores: Record<string, string>;
}>();
const montos = defineModel<Montos>({ required: true });
const id = useId();

const poner = (cargoId: string, monto: string): void => {
  montos.value = { ...montos.value, [cargoId]: monto };
};
const elegir = (renglon: RenglonPorElegir, evento: Event): void =>
  poner(renglon.cargoId, (evento.target as HTMLInputElement).checked ? renglon.maximo : '');
</script>

<template>
  <section :aria-labelledby="id" class="space-y-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 :id="id" class="text-base font-semibold">{{ titulo }}</h2>
      <p class="text-sm font-semibold tabular-nums">{{ formatearMonto(total) }}</p>
    </div>
    <p v-if="!props.renglones.length" class="text-sm text-tierra-500">No hay nada pendiente de este lado.</p>
    <ul class="space-y-2">
      <li v-for="renglon in renglones" :key="renglon.cargoId">
        <TarjetaBase :class="{ 'opacity-60': renglon.apagado }">
          <label class="flex items-start gap-3">
            <input
              type="checkbox"
              class="mt-1 size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
              :checked="!!montos[renglon.cargoId]"
              :disabled="!!renglon.apagado"
              @change="elegir(renglon, $event)"
            />
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-center gap-2 font-medium">
                {{ renglon.etiqueta }}
                <InsigniaBase v-if="renglon.sinFactura">Sin factura</InsigniaBase>
              </span>
              <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ renglon.detalle }}</span>
              <span class="block text-sm">Queda por pagar {{ formatearMonto(renglon.saldo) }}</span>
              <span v-if="renglon.apagado" class="block text-sm font-medium">{{ renglon.apagado }}</span>
            </span>
          </label>
          <div v-if="montos[renglon.cargoId] !== undefined && !renglon.apagado" class="mt-2 pl-8">
            <CampoTexto
              :model-value="montos[renglon.cargoId] ?? ''"
              :etiqueta="`Cuánto se compensa de ${renglon.etiqueta}`"
              tipo="number"
              paso="0.01"
              modo-de-entrada="decimal"
              :error="errores[`${lado}.${renglon.cargoId}`]"
              @update:model-value="poner(renglon.cargoId, montoEscrito($event))"
            />
          </div>
        </TarjetaBase>
      </li>
    </ul>
  </section>
</template>
