<script setup lang="ts">
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { conMonto, type LineaEnFormulario } from '../composables/edicion-de-partida';
import type { OpcionDeSelector } from '../composables/opciones-de-partida';

/** Una línea de la partida: cuenta, monto en el Debe o en el Haber, y detalle. En celular se apila. */
defineProps<{
  numero: number;
  cuentas: OpcionDeSelector[];
  terceros: OpcionDeSelector[];
  conTerceros: boolean;
  pideTercero: boolean;
  puedeQuitar: boolean;
}>();
const emit = defineEmits<{ quitar: [] }>();
const linea = defineModel<LineaEnFormulario>({ required: true });
const alEscribir = (lado: 'debe' | 'haber', valor: string | number | null | undefined): void => {
  linea.value = conMonto(linea.value, lado, valor);
};
</script>

<template>
  <li class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700" :aria-label="`Línea ${numero}`">
    <div class="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
      <CampoSelector
        v-model="linea.cuentaId"
        :etiqueta="`Cuenta de la línea ${numero}`"
        :opciones="cuentas"
        texto-vacio="Elija una cuenta"
        requerido
      />
      <CampoTexto
        :model-value="linea.debe"
        etiqueta="Debe"
        tipo="number"
        paso="0.01"
        placeholder="0.00"
        @update:model-value="(valor) => alEscribir('debe', valor)"
      />
      <CampoTexto
        :model-value="linea.haber"
        etiqueta="Haber"
        tipo="number"
        paso="0.01"
        placeholder="0.00"
        @update:model-value="(valor) => alEscribir('haber', valor)"
      />
      <BotonBase
        variante="fantasma"
        pequeno
        :icono="X"
        :deshabilitado="!puedeQuitar"
        :aria-label="`Quitar la línea ${numero}`"
        @click="emit('quitar')"
      />
    </div>
    <div class="mt-3 grid gap-3 sm:grid-cols-2">
      <CampoTexto v-model="linea.descripcion" etiqueta="Detalle de la línea" :longitud-maxima="300" />
      <CampoSelector
        v-if="conTerceros"
        v-model="linea.terceroId"
        :etiqueta="pideTercero ? 'Tercero (la cuenta lo pide)' : 'Tercero'"
        :requerido="pideTercero"
        :opciones="terceros"
        texto-vacio="Sin tercero"
      />
    </div>
  </li>
</template>
