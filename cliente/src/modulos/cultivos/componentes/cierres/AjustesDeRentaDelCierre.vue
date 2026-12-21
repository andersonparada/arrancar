<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import { bajaLaRenta, type AjusteEditado } from '../../composables/cierres/edicion-de-cierre';
import type { AjusteDeRenta } from '../../servicios/cierres.api';

/**
 * La renta en porcentaje se ajusta contra lo cosechado: lo que sobra se revierte (solo se muestra) y lo que falta se
 * devenga. Quien cierra puede bajar lo que falta (hasta cero, con motivo) o dar el valor de mercado del cierre.
 */
defineProps<{ ajustes: AjusteDeRenta[] }>();
const editados = defineModel<Record<string, AjusteEditado>>({ required: true });
const vacio = (): AjusteEditado => ({ cantidad: '', valorUnitario: '', motivo: '' });
const de = (id: string): AjusteEditado => editados.value[id] ?? vacio();
const poner = (id: string, campo: keyof AjusteEditado, valor: string | number | null | undefined) =>
  (editados.value[id] = { ...de(id), [campo]: String(valor ?? '') });
const monto = (valor: string | null) => (valor === null ? '' : ` (${formatearMonto(valor)})`);
</script>

<template>
  <fieldset v-if="ajustes.length" class="space-y-4">
    <legend class="text-sm font-medium">Renta en especie por porcentaje</legend>
    <div
      v-for="(ajuste, indice) in ajustes"
      :key="ajuste.contratoId"
      class="space-y-3 rounded-lg border border-tierra-200 p-3 dark:border-tierra-700"
    >
      <p class="text-sm font-medium">Contrato {{ indice + 1 }}</p>
      <p v-if="ajuste.sentido === 'revertir'" class="text-sm">
        Se revierte {{ formatearCantidad(ajuste.cantidad.replace('-', '')) }} devengado de más{{ monto(ajuste.monto) }}.
      </p>
      <template v-else>
        <p class="text-sm">
          Falta devengar {{ formatearCantidad(ajuste.cantidadPropuesta) }}{{ monto(ajuste.monto) }}.
        </p>
        <div class="grid gap-3 sm:grid-cols-2">
          <CampoTexto
            :model-value="de(ajuste.contratoId).cantidad"
            etiqueta="Cantidad a devengar"
            modo-de-entrada="decimal"
            :placeholder="ajuste.cantidadPropuesta"
            ayuda="Déjela vacía para devengar todo lo que falta; escriba 0 para no devengar nada."
            @update:model-value="poner(ajuste.contratoId, 'cantidad', $event)"
          />
          <CampoTexto
            :model-value="de(ajuste.contratoId).valorUnitario"
            etiqueta="Valor de mercado: Q por unidad"
            modo-de-entrada="decimal"
            :placeholder="ajuste.valorUnitario ?? ''"
            ayuda="Si el último devengo es viejo, revise este valor."
            @update:model-value="poner(ajuste.contratoId, 'valorUnitario', $event)"
          />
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
  </fieldset>
</template>
