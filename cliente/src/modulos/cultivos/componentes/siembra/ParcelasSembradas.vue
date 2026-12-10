<script setup lang="ts">
import { computed } from 'vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  opcionesDeParcelas,
  quedanParcelasPorAgregar,
  renglonNuevo,
  vistaDeLaSuma,
  type RenglonDeParcela,
} from '../../composables/siembra/edicion-de-parcelas';
import {
  ABREVIATURAS_DE_UNIDAD,
  OPCIONES_DE_UNIDAD,
  vistaPreviaDeSuperficie,
  type AjustesDeSuperficie,
  type VistaPreviaDeSuperficie,
} from '../../composables/superficie/unidades-de-superficie';
import type { ParcelaParaSembrar } from '../../servicios/referencias-de-siembra.api';
import CalculadoraDeSuperficie from './CalculadoraDeSuperficie.vue';

/**
 * Las parcelas que se siembran y cuánto de cada una, con la calculadora de superficie: se escribe la cifra como la lee
 * el operador (cuerdas, manzanas…) y se ve en vivo lo que se va a guardar. Cada parcela se elige una sola vez. El
 * servidor decide si el área cabe en la superficie útil libre y lo dice en el renglón.
 */
const props = defineProps<{
  parcelas: ParcelaParaSembrar[];
  ajustes: AjustesDeSuperficie;
  errores: Record<string, string>;
  mostrar: (metrosCuadrados: string | null) => string;
  /** Un ciclo asociado declara qué parte de cada parcela ocupa para el reparto. */
  conFactor?: boolean;
  /** Sin localidad elegida todavía no hay parcelas que ofrecer. */
  sinLocalidad?: boolean;
}>();
const renglones = defineModel<RenglonDeParcela[]>({ required: true });

const UTIL_VACIA: VistaPreviaDeSuperficie = { estado: 'vacia', mensaje: null, equivalencias: [], centesimas: null };
const suma = computed(() => vistaDeLaSuma(renglones.value, props.ajustes));
const textoDeLaSuma = computed(() =>
  (suma.value.vista?.equivalencias ?? [])
    .map(({ cifra, unidad }) => `${cifra} ${ABREVIATURAS_DE_UNIDAD[unidad]}`)
    .join(' · '),
);
const puedeAgregar = computed(() => quedanParcelasPorAgregar(props.parcelas, renglones.value));
const unidades = opcionesDeLista(OPCIONES_DE_UNIDAD, false);

const vistaDe = (renglon: RenglonDeParcela) =>
  vistaPreviaDeSuperficie(
    { cifra: String(renglon.cifra ?? ''), unidad: renglon.unidad, varasPorLadoDeCuerda: renglon.varasPorLadoDeCuerda },
    props.ajustes.factores,
  );
const utilDe = (renglon: RenglonDeParcela): string | null =>
  props.parcelas.find(({ id }) => id === renglon.parcelaId)?.superficieUtilM2 ?? null;
const errorDe = (indice: number, campo: string): string | undefined => props.errores[`parcelas.${indice}.${campo}`];

const agregar = (): void => void renglones.value.push(renglonNuevo(props.ajustes));
const quitar = (indice: number): void => void renglones.value.splice(indice, 1);
</script>

<template>
  <div class="space-y-3">
    <p v-if="sinLocalidad" class="text-sm text-tierra-600 dark:text-tierra-300">
      Elija primero la localidad: las parcelas son las de esa localidad.
    </p>
    <p v-else-if="!parcelas.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      No hay parcelas activas en esta localidad. Regístrelas en Parcelas y vuelva.
    </p>
    <p v-if="errores.parcelas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.parcelas }}</p>

    <ul class="space-y-3">
      <li
        v-for="(renglon, indice) in renglones"
        :key="renglon.clave"
        class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <div class="flex items-end gap-2">
          <div class="min-w-0 flex-1">
            <CampoSelector
              v-model="renglon.parcelaId"
              :etiqueta="`Parcela ${indice + 1}`"
              :opciones="opcionesDeParcelas(parcelas, renglones, renglon.parcelaId)"
              :deshabilitado="sinLocalidad"
              requerido
              :error="errorDe(indice, 'parcelaId')"
            />
          </div>
          <BotonBase
            v-if="renglones.length > 1"
            variante="fantasma"
            :icono="Trash2"
            :aria-label="`Quitar la parcela ${indice + 1}`"
            @click="quitar(indice)"
          />
        </div>
        <p v-if="utilDe(renglon)" class="text-xs text-tierra-600 dark:text-tierra-300">
          Superficie útil de la parcela: {{ mostrar(utilDe(renglon)) }}
        </p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CampoTexto
            v-model="renglon.cifra"
            etiqueta="Superficie sembrada"
            tipo="number"
            paso="any"
            requerido
            :error="errorDe(indice, 'cantidad')"
          />
          <CampoSelector
            v-model="renglon.unidad"
            etiqueta="Unidad"
            :opciones="unidades"
            requerido
            :error="errorDe(indice, 'unidad')"
          />
        </div>
        <CampoTexto
          v-if="renglon.unidad === 'cuerda'"
          v-model="renglon.varasPorLadoDeCuerda"
          etiqueta="Varas por lado de la cuerda"
          tipo="number"
          requerido
          :error="errorDe(indice, 'varasPorLadoDeCuerda')"
        />
        <CampoTexto
          v-if="conFactor"
          v-model="renglon.factorDeOcupacion"
          etiqueta="Parte que ocupa para el reparto (0 a 1)"
          tipo="number"
          paso="any"
          ayuda="Un ciclo asociado no suma área. Sin escribir nada vale 0: no recibe costos comunes."
          :error="errorDe(indice, 'factorDeOcupacion')"
        />
        <CalculadoraDeSuperficie :total="vistaDe(renglon)" :util="UTIL_VACIA" />
      </li>
    </ul>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <BotonBase v-if="puedeAgregar" variante="secundario" :icono="Plus" @click="agregar">
        Agregar otra parcela
      </BotonBase>
      <p v-if="suma.vista && renglones.length > 1" class="text-sm font-medium wrap-break-word" aria-live="polite">
        Suma: {{ textoDeLaSuma }}
        <span v-if="suma.pendientes" class="font-normal text-tierra-600 dark:text-tierra-300">
          ({{ suma.pendientes }} sin completar)
        </span>
      </p>
    </div>
  </div>
</template>
