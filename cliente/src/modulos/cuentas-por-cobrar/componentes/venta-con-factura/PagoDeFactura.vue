<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { CondicionDeVenta } from '../../servicios/ventas.api';
import type { MedioParaCobrar, PagoEnEdicion } from '../../composables/edicion-de-cobro';
import PagosDeLaVenta from '../ventas/PagosDeLaVenta.vue';

/** Cómo se paga lo facturado: de contado, al crédito o una parte ahora. */
defineProps<{
  condiciones: { valor: CondicionDeVenta; texto: string }[];
  medios: MedioParaCobrar[];
  total: number;
  pagado: number;
  /** Por qué no hay ninguna condición que ofrecer y qué hacer. */
  sinSalida: string | null;
  /** Con Bancos y venta directa: que aquí solo se anota efectivo y cómo cobrar lo demás. */
  avisoDeEfectivo?: { texto: string; pasarACredito: boolean } | null;
}>();
const condicion = defineModel<CondicionDeVenta>('condicion', { required: true });
const pagos = defineModel<PagoEnEdicion[]>('pagos', { required: true });
defineEmits<{ agregar: [monto: number] }>();
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="font-semibold">El pago</h2>
    <fieldset v-if="condiciones.length > 0">
      <legend class="mb-1 text-sm font-medium">Cómo paga</legend>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="opcion in condiciones"
          :key="opcion.valor"
          class="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm ring-1 ring-tierra-200 has-checked:bg-campo-100 has-checked:ring-campo-600 has-focus-visible:ring-2 dark:ring-tierra-700 dark:has-checked:bg-campo-900"
        >
          <input v-model="condicion" type="radio" name="condicion-con-factura" :value="opcion.valor" />
          {{ opcion.texto }}
        </label>
      </div>
    </fieldset>
    <div
      v-if="avisoDeEfectivo"
      role="note"
      class="space-y-2 rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
    >
      <p>{{ avisoDeEfectivo.texto }}</p>
      <BotonBase v-if="avisoDeEfectivo.pasarACredito" variante="secundario" pequeno @click="condicion = 'credito'">
        Pasar a "Al crédito"
      </BotonBase>
    </div>
    <p v-if="sinSalida" role="status" class="text-sm text-amber-800 dark:text-amber-300">{{ sinSalida }}</p>
    <p v-else-if="condicion === 'credito'" class="text-sm text-tierra-600 dark:text-tierra-300">
      Queda todo debiendo; cóbrelo después desde «Cobrar».
    </p>
    <PagosDeLaVenta
      v-else
      v-model="pagos"
      :medios="medios"
      :tope="total"
      :pagado="pagado"
      :exacto="condicion === 'contado'"
      @agregar="$emit('agregar', $event)"
    />
  </TarjetaBase>
</template>
