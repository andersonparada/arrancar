<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { rotuloDelContrato, textoDeReversion } from '../../composables/cierres/ajustes-de-renta-del-cierre';
import type { DatoQueFalta } from '../../composables/cierres/dato-que-falta';
import type { AjusteEditado } from '../../composables/cierres/edicion-de-cierre';
import type { AjusteDeRenta } from '../../servicios/cierres.api';
import RentaPorAnotarDelCierre from './RentaPorAnotarDelCierre.vue';

/**
 * La renta que es un porcentaje de la cosecha se ajusta contra lo cosechado: lo anotado de más se quita (solo se lee) y
 * lo que falta se anota. Quien cierra puede bajarlo (hasta cero, con motivo) o dar el precio de venta; el precio es
 * dinero y solo lo ve y lo escribe quien tiene `costos.ver`.
 */
const props = defineProps<{
  ajustes: AjusteDeRenta[];
  /** El dato que el servidor pidió y que todavía no hay propuesta de dónde sacarlo. */
  pedido: DatoQueFalta | null;
  verCostos: boolean;
  fechaDelCierre: string;
  /** Días desde la última renta anotada para avisar que se revise el precio; 0 apaga el aviso. */
  diasParaDevengoAntiguo: number;
}>();
const editados = defineModel<Record<string, AjusteEditado>>({ required: true });
const vacio = (): AjusteEditado => ({ cantidad: '', valorUnitario: '', motivo: '' });
const de = (id: string): AjusteEditado => editados.value[id] ?? vacio();
const poner = (id: string, campo: 'valorUnitario', valor: string | number | null | undefined) =>
  (editados.value[id] = { ...de(id), [campo]: String(valor ?? '') });
/** El precio que el servidor pidió de un contrato que aún no tiene propuesta; sin `costos.ver` no se ofrece. */
const faltante = computed(() => {
  const { pedido } = props;
  if (!props.verCostos || pedido?.tipo !== 'valorDeRenta') return null;
  const conTarjeta = props.ajustes.some((a) => a.sentido === 'devengar' && a.contratoId === pedido.contratoId);
  return conTarjeta ? null : pedido;
});
</script>

<template>
  <fieldset v-if="ajustes.length || faltante" class="space-y-4">
    <legend class="text-sm font-medium">Renta que se paga con parte de la cosecha</legend>
    <div
      v-for="ajuste in ajustes"
      :key="ajuste.contratoId"
      class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700"
    >
      <p class="text-sm font-medium">{{ rotuloDelContrato(ajuste) }} · {{ ajuste.articuloNombre }}</p>
      <p v-if="ajuste.sentido === 'revertir'" class="text-sm">{{ textoDeReversion(ajuste) }}</p>
      <RentaPorAnotarDelCierre
        v-else
        :model-value="de(ajuste.contratoId)"
        :ajuste="ajuste"
        :ver-costos="verCostos"
        :fecha-del-cierre="fechaDelCierre"
        :dias-para-devengo-antiguo="diasParaDevengoAntiguo"
        @update:model-value="editados[ajuste.contratoId] = $event"
      />
    </div>
    <div v-if="faltante" class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700">
      <p class="text-sm font-medium">Contrato {{ faltante.numero }} · {{ faltante.producto }}</p>
      <CampoTexto
        :model-value="de(faltante.contratoId).valorUnitario"
        :etiqueta="`Precio de venta: Q por ${faltante.unidad}`"
        modo-de-entrada="decimal"
        requerido
        ayuda="Falta el precio con que anotar esta renta. Escríbalo y el cierre se vuelve a calcular."
        @update:model-value="poner(faltante.contratoId, 'valorUnitario', $event)"
      />
    </div>
  </fieldset>
</template>
