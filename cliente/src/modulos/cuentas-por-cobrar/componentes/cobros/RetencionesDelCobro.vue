<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeCobro } from '../../composables/cobros/edicion-de-cobro';
import { cargosDeLaFactura, conCargosDeRetencion } from '../../composables/cobros/cargo-de-la-retencion';
import { avisoDeRetencionParecida } from '../../composables/cobros/retencion-parecida';
import {
  admiteRetencion,
  admiteRetencionInicial,
  retencionesCobrables,
} from '../../composables/cobros/retenciones-iniciales';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import AvisoDeRetenciones from './AvisoDeRetenciones.vue';
import FilaDeRetencionNueva from './FilaDeRetencionNueva.vue';
import RetencionInformada from './RetencionInformada.vue';

/**
 * Las retenciones que el cliente descontó: las que ya están informadas en Libro de ventas se marcan, y las que no se
 * informan aquí. Una retención no es dinero: rebaja lo que el cliente debe, igual que un pago.
 */
const props = defineProps<{
  cargos: CargoParaCobrar[];
  disponibles: RetencionPorDescontar[];
  error?: string;
  /** Por qué no se ven las retenciones ya informadas. No impide cobrar. */
  aviso?: string | null;
}>();
const edicion = defineModel<EdicionDeCobro>({ required: true });
defineEmits<{ agregar: []; quitar: [indice: number]; reintentar: [] }>();

const opcionesDe = (cargos: CargoParaCobrar[]) => [
  { valor: null as string | null, texto: 'Elija la factura' },
  ...cargos.map((cargo) => ({ valor: cargo.id as string | null, texto: tituloDeDocumento(cargo) })),
];
const facturas = computed(() => opcionesDe(props.cargos.filter(admiteRetencion)));
const iniciales = computed(() => opcionesDe(props.cargos.filter(admiteRetencionInicial)));
const cobrables = computed(() => retencionesCobrables(props.disponibles, props.cargos));
const resueltos = computed(
  () => conCargosDeRetencion(edicion.value, props.disponibles, props.cargos).cargosDeRetencion,
);
// La que se marca para descontar ya no estorba a la que se informa.
const avisoDe = (nueva: EdicionDeCobro['retencionesNuevas'][number]) =>
  avisoDeRetencionParecida(nueva, {
    cargos: props.cargos,
    disponibles: props.disponibles.filter(({ id }) => !edicion.value.retencionesElegidas.includes(id)),
  });
const cargosDe = (retencion: RetencionPorDescontar) =>
  cargosDeLaFactura(retencion, props.cargos).map((cargo, indice) => ({
    valor: cargo.id as string | null,
    texto: `Cargo ${indice + 1} · ${tituloDeDocumento(cargo)} · debe ${formatearMonto(cargo.saldo)}`,
  }));
</script>

<template>
  <div class="space-y-3">
    <h2 class="font-semibold">Retenciones del cliente</h2>
    <AvisoDeRetenciones v-if="aviso" :mensaje="aviso" @reintentar="$emit('reintentar')" />
    <fieldset v-if="cobrables.length > 0" class="space-y-2">
      <legend class="text-sm text-tierra-600 dark:text-tierra-300">Retenciones de este cliente sin descontar</legend>
      <RetencionInformada
        v-for="retencion in cobrables"
        :key="retencion.id"
        v-model="edicion"
        :retencion="retencion"
        :documentos="iniciales"
        :cargos="cargosDe(retencion)"
        :cargo-elegido="resueltos[retencion.id] ?? null"
      />
    </fieldset>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-300">{{ error }}</p>
    <ul v-if="edicion.retencionesNuevas.length > 0" class="space-y-3">
      <FilaDeRetencionNueva
        v-for="(retencion, indice) in edicion.retencionesNuevas"
        :key="indice"
        :model-value="retencion"
        :facturas="facturas"
        :numero="indice + 1"
        :aviso="avisoDe(retencion)"
        @quitar="$emit('quitar', indice)"
      />
    </ul>
    <BotonBase
      variante="secundario"
      pequeno
      :icono="Plus"
      :deshabilitado="facturas.length === 1"
      @click="$emit('agregar')"
    >
      Informar una retención
    </BotonBase>
    <p v-if="facturas.length === 1" class="text-xs text-tierra-500">
      Hace falta una factura o una nota de débito con saldo para informar una retención.
    </p>
  </div>
</template>
