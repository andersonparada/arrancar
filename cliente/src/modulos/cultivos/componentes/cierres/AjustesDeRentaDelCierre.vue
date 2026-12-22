<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  avisoDeDevengoAntiguo,
  devengoAntiguo,
  propuestaDeValor,
  rotuloDelContrato,
  textoDeReversion,
} from '../../composables/cierres/ajustes-de-renta-del-cierre';
import type { DatoQueFalta } from '../../composables/cierres/dato-que-falta';
import { bajaLaRenta, type AjusteEditado } from '../../composables/cierres/edicion-de-cierre';
import type { AjusteDeRenta } from '../../servicios/cierres.api';

/**
 * La renta en porcentaje se ajusta contra lo cosechado: lo que sobra se revierte (solo se lee) y lo que falta se
 * devenga. Quien cierra puede bajar lo que falta (hasta cero, con motivo) o dar el valor de mercado del cierre; el
 * valor es dinero y solo lo ve y lo escribe quien tiene `costos.ver`.
 */
const props = defineProps<{
  ajustes: AjusteDeRenta[];
  /** El dato que el servidor pidió y que todavía no hay propuesta de dónde sacarlo. */
  pedido: DatoQueFalta | null;
  verCostos: boolean;
  fechaDelCierre: string;
  /** Días desde el último devengo para avisar que se revise el valor; 0 apaga el aviso. */
  diasParaDevengoAntiguo: number;
}>();
const editados = defineModel<Record<string, AjusteEditado>>({ required: true });
const vacio = (): AjusteEditado => ({ cantidad: '', valorUnitario: '', motivo: '' });
const de = (id: string): AjusteEditado => editados.value[id] ?? vacio();
const poner = (id: string, campo: keyof AjusteEditado, valor: string | number | null | undefined) =>
  (editados.value[id] = { ...de(id), [campo]: String(valor ?? '') });
const monto = (valor: string | null) => (valor === null ? '' : ` (${formatearMonto(valor)})`);
const esAntiguo = (ajuste: AjusteDeRenta) =>
  devengoAntiguo(ajuste, { fechaDelCierre: props.fechaDelCierre, dias: props.diasParaDevengoAntiguo });
/** El valor que el servidor pidió de un contrato que aún no tiene propuesta; sin `costos.ver` no se ofrece. */
const faltante = computed(() => {
  const { pedido } = props;
  if (!props.verCostos || pedido?.tipo !== 'valorDeRenta') return null;
  return props.ajustes.some((ajuste) => ajuste.contratoId === pedido.contratoId) ? null : pedido;
});
</script>

<template>
  <fieldset v-if="ajustes.length || faltante" class="space-y-4">
    <legend class="text-sm font-medium">Renta en especie por porcentaje</legend>
    <div
      v-for="ajuste in ajustes"
      :key="ajuste.contratoId"
      class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700"
    >
      <p class="text-sm font-medium">{{ rotuloDelContrato(ajuste) }} · {{ ajuste.articuloNombre }}</p>
      <p v-if="ajuste.sentido === 'revertir'" class="text-sm">{{ textoDeReversion(ajuste) }}</p>
      <template v-else>
        <p class="text-sm">
          Falta devengar {{ formatearCantidad(ajuste.cantidadPropuesta, ajuste.unidad) }}{{ monto(ajuste.monto) }}.
        </p>
        <div class="grid gap-3 sm:grid-cols-2">
          <CampoTexto
            :model-value="de(ajuste.contratoId).cantidad"
            :etiqueta="`Cantidad a devengar (${ajuste.unidad})`"
            modo-de-entrada="decimal"
            :placeholder="ajuste.cantidadPropuesta"
            ayuda="Déjela vacía para devengar todo lo que falta; escriba 0 para no devengar nada."
            @update:model-value="poner(ajuste.contratoId, 'cantidad', $event)"
          />
          <CampoTexto
            v-if="verCostos"
            :model-value="de(ajuste.contratoId).valorUnitario"
            :etiqueta="`Valor de mercado: Q por ${ajuste.unidad}`"
            modo-de-entrada="decimal"
            :placeholder="ajuste.valorUnitario ?? ''"
            ayuda="Déjelo vacío para usar el del último devengo."
            @update:model-value="poner(ajuste.contratoId, 'valorUnitario', $event)"
          />
        </div>
        <div
          v-if="verCostos && esAntiguo(ajuste)"
          class="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
          role="status"
        >
          <p>{{ avisoDeDevengoAntiguo(ajuste) }}</p>
          <BotonBase
            v-if="propuestaDeValor(ajuste)"
            variante="secundario"
            pequeno
            @click="poner(ajuste.contratoId, 'valorUnitario', propuestaDeValor(ajuste)?.valor)"
          >
            Usar {{ formatearMonto(propuestaDeValor(ajuste)?.valor) }} por {{ ajuste.unidad }}
          </BotonBase>
          <p v-if="propuestaDeValor(ajuste)" class="text-xs">
            {{ propuestaDeValor(ajuste)?.texto }}. Es solo una propuesta: puede cambiarla.
          </p>
        </div>
        <CampoTexto
          v-if="bajaLaRenta(editados[ajuste.contratoId], ajuste)"
          :model-value="de(ajuste.contratoId).motivo"
          etiqueta="Por qué baja la renta"
          requerido
          :longitud-maxima="300"
          @update:model-value="poner(ajuste.contratoId, 'motivo', $event)"
        />
      </template>
    </div>
    <div v-if="faltante" class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700">
      <p class="text-sm font-medium">Contrato {{ faltante.numero }} · {{ faltante.producto }}</p>
      <CampoTexto
        :model-value="de(faltante.contratoId).valorUnitario"
        :etiqueta="`Valor de mercado: Q por ${faltante.unidad}`"
        modo-de-entrada="decimal"
        requerido
        ayuda="Falta el valor con que devengar esta renta. Anótelo y el cierre se vuelve a calcular."
        @update:model-value="poner(faltante.contratoId, 'valorUnitario', $event)"
      />
    </div>
  </fieldset>
</template>
