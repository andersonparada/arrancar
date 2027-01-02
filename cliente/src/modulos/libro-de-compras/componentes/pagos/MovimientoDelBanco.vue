<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  avisoDelElegido,
  avisoDeMovimientos,
  dondeAnotar,
  opcionesDeMovimiento,
  textoDelMovimiento,
  type MovimientoRecordado,
} from '../../composables/pagos/opciones-del-pago';
import type { OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';

/** El cheque, transferencia o crédito de Bancos: se busca en el servidor; sin permiso de verlos, se dice qué hacer. */
const props = defineProps<{ opciones: OpcionesDelPago; devolucion?: boolean; aclarar?: boolean; error?: string }>();
const movimientoId = defineModel<string | null>({ required: true });

const recordado = ref<MovimientoRecordado | null>(null);
/** El de la lista que se ve; si buscar otro lo quitó, el que ya se recordaba. */
function recordar(id: string | null): MovimientoRecordado | null {
  const { movimientos, proveedorDeLaLista: proveedorId, yaTiene } = props.opciones;
  const enLaLista = movimientos.find((m) => m.id === id);
  if (enLaLista) return { movimiento: enLaLista, proveedorId };
  if (recordado.value?.movimiento.id === id) return recordado.value;
  return yaTiene && yaTiene.id === id ? { movimiento: yaTiene, proveedorId } : null;
}
watch(
  () => [movimientoId.value, props.opciones.movimientos] as const,
  ([id]) => (recordado.value = recordar(id)),
  { immediate: true },
);
const elegido = computed(() => recordado.value?.movimiento ?? null);
const avisoDelCheque = computed(() => avisoDelElegido(recordado.value, props.opciones.proveedorDeLaLista));
const lista = computed(() => opcionesDeMovimiento(props.opciones.movimientos, elegido.value));
const aviso = computed(() => {
  const { buscado, movimientos, hayMas, falloDeBusqueda } = props.opciones;
  if (falloDeBusqueda) return textos.noSeBusco;
  return avisoDeMovimientos({ buscado, cantidad: movimientos.length, hayMas });
});
/** Solo al pagar existe «No sé todavía». */
const admiteNoSe = computed(() => !props.devolucion && !props.aclarar);
/** El que ya tiene, para quien no puede escoger otro. */
const conservado = computed(() =>
  props.opciones.yaTiene?.id === movimientoId.value ? props.opciones.yaTiene : undefined,
);

const sesion = usarSesion();
const enlaces = computed(() => dondeAnotar(!!props.devolucion, (permiso) => sesion.puede(permiso)));

// Al volver de anotarlo en la otra pestaña, la lista se pide de nuevo.
const alVolver = () => {
  if (document.visibilityState === 'visible') props.opciones.reintentar();
};
onMounted(() => document.addEventListener('visibilitychange', alVolver));
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));
</script>

<template>
  <p v-if="opciones.sinAccesoAlBanco" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ textos.sinAccesoAlBanco }}
    <template v-if="movimientoId">
      {{ textos.seMantieneElMovimiento }}<template v-if="conservado"> {{ textoDelMovimiento(conservado) }}</template
      >.
    </template>
    <template v-else>{{ admiteNoSe ? textos.sinAccesoElijaNoSe : textos.sinAccesoPidaAQuienVe }}</template>
  </p>
  <div v-else-if="!opciones.fallo" class="space-y-1">
    <CampoSelector
      v-model="movimientoId"
      :etiqueta="devolucion ? textos.movimientoDevolucion : textos.movimiento"
      requerido
      texto-completo
      busqueda-en-servidor
      :opciones="lista"
      :aviso-en-lista="aviso"
      :texto-vacio="textos.movimientoQueYaTiene"
      :error="error"
      @buscar="opciones.buscar"
    />
    <p
      v-if="avisoDelCheque && movimientoId"
      role="status"
      class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
    >
      {{ avisoDelCheque }}
    </p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      {{ textos.movimientoVacio }} <template v-if="admiteNoSe">{{ textos.movimientoONoSe }}</template>
    </p>
    <p v-if="enlaces.length" class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <RouterLink
        v-for="enlace in enlaces"
        :key="enlace.to"
        class="font-medium underline"
        :to="enlace.to"
        target="_blank"
      >
        {{ enlace.texto }} {{ textos.enOtraPestana }}
      </RouterLink>
    </p>
  </div>
</template>
