<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeCobro } from '../../composables/cobros/edicion-de-cobro';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { nombreDelTipo } from '../../textos-de-cobros';
import FilaDeRetencionNueva from './FilaDeRetencionNueva.vue';

/**
 * Las retenciones que el cliente descontó: las que ya están informadas en Libro de ventas se marcan, y las que no se
 * informan aquí. Una retención no es dinero: rebaja lo que el cliente debe, igual que un pago.
 */
const props = defineProps<{ cargos: CargoParaCobrar[]; disponibles: RetencionPorDescontar[] }>();
const edicion = defineModel<EdicionDeCobro>({ required: true });
defineEmits<{ agregar: []; quitar: [indice: number] }>();
const facturas = computed(() => [
  { valor: null as string | null, texto: 'Elija la factura' },
  ...props.cargos.map(({ id, tipo, serie, numero }) => ({
    valor: id as string | null,
    texto: `${nombreDelTipo(tipo)} ${serie ? `${serie}-${numero}` : numero}`,
  })),
]);
const cobrables = computed(() =>
  props.disponibles.filter(({ documentoId }) => props.cargos.some((cargo) => cargo.documentoId === documentoId)),
);
</script>

<template>
  <div class="space-y-3">
    <h2 class="font-semibold">Retenciones del cliente</h2>
    <fieldset v-if="cobrables.length > 0" class="space-y-2">
      <legend class="text-sm text-tierra-600 dark:text-tierra-300">Ya informadas, todavía sin descontar</legend>
      <label v-for="retencion in cobrables" :key="retencion.id" class="flex items-start gap-3 text-sm">
        <input
          v-model="edicion.retencionesElegidas"
          type="checkbox"
          class="mt-0.5 size-5 accent-campo-700"
          :value="retencion.id"
        />
        <span
          >{{ retencion.nombreDeLaRegla }} · <strong>{{ formatearMonto(retencion.monto) }}</strong></span
        >
      </label>
    </fieldset>
    <ul v-if="edicion.retencionesNuevas.length > 0" class="space-y-3">
      <FilaDeRetencionNueva
        v-for="(retencion, indice) in edicion.retencionesNuevas"
        :key="indice"
        :model-value="retencion"
        :facturas="facturas"
        :numero="indice + 1"
        @quitar="$emit('quitar', indice)"
      />
    </ul>
    <BotonBase
      variante="secundario"
      pequeno
      :icono="Plus"
      :deshabilitado="cargos.length === 0"
      @click="$emit('agregar')"
    >
      Informar una retención
    </BotonBase>
    <p v-if="cargos.length === 0" class="text-xs text-tierra-500">
      Hace falta una factura con saldo para informar una retención.
    </p>
  </div>
</template>
