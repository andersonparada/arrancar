<script setup lang="ts">
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { computed } from 'vue';
import { centroDeLinea, conCentro } from '../composables/opciones-de-partida';
import { conMonto, type LineaEnFormulario } from '../composables/edicion-de-partida';
import type { OpcionDeSelector } from '../composables/opciones-de-partida';

/** Una línea de la partida: cuenta, monto en el Debe o en el Haber, y detalle. En celular se apila. */
defineProps<{
  numero: number;
  cuentas: OpcionDeSelector[];
  terceros: OpcionDeSelector[];
  conTerceros: boolean;
  pideTercero: boolean;
  centros: OpcionDeSelector[];
  conCentros: boolean;
  pideCentro: boolean;
  puedeQuitar: boolean;
}>();
const emit = defineEmits<{ quitar: [] }>();
const linea = defineModel<LineaEnFormulario>({ required: true });
const alEscribir = (lado: 'debe' | 'haber', valor: string | number | null | undefined): void => {
  linea.value = conMonto(linea.value, lado, valor);
};
const centro = computed({
  get: () => centroDeLinea(linea.value),
  set: (valor: string | null) => {
    linea.value = conCentro(linea.value, valor);
  },
});
</script>

<template>
  <li class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700" :aria-label="`Línea ${numero}`">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
      <CampoSelector
        v-model="linea.cuentaId"
        :etiqueta="`Cuenta de la línea ${numero}`"
        :opciones="cuentas"
        texto-vacio="Elija una cuenta"
        requerido
      />
      <CampoTexto
        :model-value="linea.debe"
        :revisar="errorDeMonto"
        etiqueta="Debe"
        tipo="number"
        paso="0.01"
        placeholder="0.00"
        @update:model-value="(valor) => alEscribir('debe', valor)"
      />
      <CampoTexto
        :model-value="linea.haber"
        :revisar="errorDeMonto"
        etiqueta="Haber"
        tipo="number"
        paso="0.01"
        placeholder="0.00"
        @update:model-value="(valor) => alEscribir('haber', valor)"
      />
      <div class="flex justify-end sm:pt-6.5">
        <BotonBase
          variante="fantasma"
          pequeno
          :icono="X"
          :deshabilitado="!puedeQuitar"
          :aria-label="`Quitar la línea ${numero}`"
          @click="emit('quitar')"
        />
      </div>
    </div>
    <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoTexto v-model="linea.descripcion" etiqueta="Detalle de la línea" :longitud-maxima="300" />
      <CampoSelector
        v-if="conTerceros"
        v-model="linea.terceroId"
        :etiqueta="pideTercero ? 'Tercero (la cuenta lo pide)' : 'Tercero'"
        :requerido="pideTercero"
        :opciones="terceros"
        texto-vacio="Sin tercero"
      />
      <CampoSelector
        v-if="pideCentro && conCentros"
        v-model="centro"
        etiqueta="Centro de costo (la cuenta lo pide)"
        requerido
        :opciones="centros"
        texto-vacio="Elija una localidad o departamento"
      />
      <p
        v-else-if="pideCentro"
        role="alert"
        class="rounded-lg bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      >
        Esta cuenta pide una localidad o departamento y su usuario no puede elegirlos. Pida el permiso para ver
        localidades o departamentos.
      </p>
    </div>
  </li>
</template>
