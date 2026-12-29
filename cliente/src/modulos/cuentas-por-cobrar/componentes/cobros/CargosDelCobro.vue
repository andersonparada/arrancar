<script setup lang="ts">
import { ListChecks } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';
import FilaDeCargoDeCobro from './FilaDeCargoDeCobro.vue';

/**
 * Las facturas del cliente con saldo, la más vieja primero, para marcar cuáles cubre este cobro y con cuánto.
 * «Repartir» llena los montos desde la más vieja con lo que se recibió.
 */
defineProps<{
  cargos: CargoParaCobrar[];
  cargando: boolean;
  fallo: string | null;
  errores: Record<string, string>;
  /** Con interés por mora: «Repartir» no empieza por la más vieja y la pantalla lo dice. */
  interesPrimero?: boolean;
  /** Por factura, lo que le quedaría debiendo y se puede perdonar (en centavos; cero si no). */
  faltantes?: Record<string, number>;
  /** Por factura, lo que le bajan las retenciones de este cobro (en centavos). */
  retenidos?: Record<string, number>;
}>();
const automaticos = defineModel<string[]>('automaticos', { default: () => [] });
const perdonadas = defineModel<string[]>('perdonadas', { default: () => [] });
const perdonar = (id: string, si: boolean): void => {
  perdonadas.value = si ? [...perdonadas.value, id] : perdonadas.value.filter((otro) => otro !== id);
};
const aplicado = defineModel<Record<string, string>>({ required: true });
defineEmits<{ repartir: []; reintentar: [] }>();
const poner = (id: string, monto: string): void => {
  aplicado.value = { ...aplicado.value, [id]: monto };
};
/** Lo que escribe la persona deja de seguir a la retención. */
const actualizar = (id: string, monto: string): void => {
  poner(id, monto);
  automaticos.value = automaticos.value.filter((otro) => otro !== id);
};
const cubrirEntero = (id: string, monto: string): void => {
  poner(id, monto);
  if (!automaticos.value.includes(id)) automaticos.value = [...automaticos.value, id];
};
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">Facturas que cubre</h2>
      <BotonBase v-if="cargos.length" variante="secundario" pequeno :icono="ListChecks" @click="$emit('repartir')">
        {{ interesPrimero ? 'Repartir: primero el interés' : 'Repartir desde la más vieja' }}
      </BotonBase>
    </div>
    <p v-if="cargos.length && interesPrimero" class="text-sm text-tierra-600 dark:text-tierra-300">
      «Repartir» paga primero los documentos de interés, después las facturas con mayor tasa de mora y al final las
      demás, desde la más vieja.
    </p>
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Buscando lo que debe el cliente…</p>
    <div
      v-else-if="fallo"
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300"
      role="alert"
    >
      <span>No se pudo traer lo que debe el cliente: {{ fallo }}</span>
      <BotonBase variante="secundario" pequeno @click="$emit('reintentar')">Reintentar</BotonBase>
    </div>
    <p
      v-else-if="cargos.length === 0"
      class="rounded-lg bg-tierra-100 p-3 text-sm text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200"
    >
      Este cliente no tiene facturas con saldo. Si recibió dinero, quedará como un anticipo a su favor.
    </p>
    <ul v-else class="space-y-2">
      <FilaDeCargoDeCobro
        v-for="cargo in cargos"
        :key="cargo.id"
        :cargo="cargo"
        :model-value="aplicado[cargo.id] ?? ''"
        :error="errores[`cargo-${cargo.id}`]"
        :faltante="faltantes?.[cargo.id]"
        :retenido="retenidos?.[cargo.id]"
        :perdonar="perdonadas.includes(cargo.id)"
        @entero="cubrirEntero(cargo.id, $event)"
        @update:perdonar="perdonar(cargo.id, $event)"
        @update:model-value="actualizar(cargo.id, $event)"
      />
    </ul>
  </div>
</template>
