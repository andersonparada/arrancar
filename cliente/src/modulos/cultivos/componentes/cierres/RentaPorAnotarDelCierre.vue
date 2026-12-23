<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  avisoDeDevengoAntiguo,
  ayudaDelPrecio,
  devengoAntiguo,
  precioDelCampo,
} from '../../composables/cierres/ajustes-de-renta-del-cierre';
import { bajaLaRenta, sinPagar, type AjusteEditado } from '../../composables/cierres/edicion-de-cierre';
import type { AjusteDeRenta } from '../../servicios/cierres.api';
import ProductoDeLaRentaDelCierre from './ProductoDeLaRentaDelCierre.vue';

/** La renta que falta anotar de un contrato: cuánto, a qué precio, y con qué producto si no es el pactado. */
const props = defineProps<{
  ajuste: AjusteDeRenta;
  verCostos: boolean;
  fechaDelCierre: string;
  diasParaDevengoAntiguo: number;
}>();
const editado = defineModel<AjusteEditado>({ required: true });
const poner = (campo: 'cantidad' | 'valorUnitario' | 'motivo', valor: string | number | null | undefined) =>
  (editado.value = { ...editado.value, [campo]: String(valor ?? '') });
const antiguo = computed(() =>
  devengoAntiguo(props.ajuste, { fechaDelCierre: props.fechaDelCierre, dias: props.diasParaDevengoAntiguo }),
);
const ayudaDelMotivo = computed(() => {
  if (editado.value.motivo.trim()) return undefined;
  const que = sinPagar(editado.value) ? 'no se paga' : 'baja la renta';
  return `Escriba por qué ${que}: sin eso no se puede cerrar.`;
});
const monto = computed(() => (props.ajuste.monto === null ? '' : ` (${formatearMonto(props.ajuste.monto)})`));
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm">
      Falta anotar {{ formatearCantidad(ajuste.cantidadPropuesta, ajuste.unidad) }} de renta{{ monto }}.
    </p>
    <ProductoDeLaRentaDelCierre v-model="editado" :ajuste="ajuste" />
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        :model-value="editado.cantidad"
        :etiqueta="`Cantidad por anotar (${ajuste.unidad})`"
        modo-de-entrada="decimal"
        :placeholder="ajuste.cantidadPropuesta"
        ayuda="Déjela vacía para anotar todo lo que falta; escriba 0 si no se va a pagar."
        @update:model-value="poner('cantidad', $event)"
      />
      <CampoTexto
        v-if="verCostos"
        :model-value="editado.valorUnitario"
        :etiqueta="`Precio de venta: Q por ${ajuste.unidad}`"
        modo-de-entrada="decimal"
        :placeholder="precioDelCampo(ajuste)"
        :ayuda="ayudaDelPrecio(ajuste)"
        @update:model-value="poner('valorUnitario', $event)"
      />
    </div>
    <p
      v-if="verCostos && antiguo"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="status"
    >
      {{ avisoDeDevengoAntiguo(ajuste) }}
    </p>
    <CampoTexto
      v-if="bajaLaRenta(editado, ajuste)"
      :model-value="editado.motivo"
      etiqueta="Por qué baja la renta"
      requerido
      :ayuda="ayudaDelMotivo"
      :longitud-maxima="300"
      @update:model-value="poner('motivo', $event)"
    />
    <BotonBase
      v-if="ajuste.articuloDistinto && !sinPagar(editado)"
      variante="fantasma"
      pequeno
      @click="poner('cantidad', '0')"
    >
      Esta renta no se paga
    </BotonBase>
  </div>
</template>
