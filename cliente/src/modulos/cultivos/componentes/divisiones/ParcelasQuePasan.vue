<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { pasarEntera, resumenDeDivision, type ParcelaQuePasa } from '../../composables/divisiones/edicion-de-division';
import {
  OPCIONES_DE_UNIDAD,
  vistaPreviaDeSuperficie,
  type AjustesDeSuperficie,
  type VistaPreviaDeSuperficie,
} from '../../composables/superficie/unidades-de-superficie';
import CalculadoraDeSuperficie from '../siembra/CalculadoraDeSuperficie.vue';

/**
 * Las parcelas del ciclo de origen y cuánto de cada una pasa al ciclo nuevo. Se escribe la cifra en la unidad que el
 * operador use (con su equivalencia en vivo) o se toca «Pasa entera»; una parcela sin cifra se queda en el origen. Abajo
 * se ve qué parte del área pasa. El servidor decide si el reparto es válido y lo dice en el renglón.
 */
const props = defineProps<{
  ajustes: AjustesDeSuperficie;
  errores: Record<string, string>;
  mostrar: (metrosCuadrados: string | null) => string;
}>();
const parcelas = defineModel<ParcelaQuePasa[]>({ required: true });

const unidades = opcionesDeLista(OPCIONES_DE_UNIDAD, false);
const SIN_UTIL: VistaPreviaDeSuperficie = { estado: 'vacia', mensaje: null, equivalencias: [], centesimas: null };
const resumen = computed(() => resumenDeDivision(parcelas.value, props.ajustes.factores));
const vistaDe = (parcela: ParcelaQuePasa) =>
  vistaPreviaDeSuperficie(
    { cifra: String(parcela.cifra ?? ''), unidad: parcela.unidad, varasPorLadoDeCuerda: parcela.varasPorLadoDeCuerda },
    props.ajustes.factores,
  );
const errorDe = (indice: number, campo: string): string | undefined => props.errores[`parcelas.${indice}.${campo}`];
const entera = (indice: number): void => void (parcelas.value[indice] = pasarEntera(parcelas.value[indice]!));
const ninguna = (parcela: ParcelaQuePasa): void => void (parcela.cifra = '');
</script>

<template>
  <div class="space-y-3">
    <p v-if="errores.parcelas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.parcelas }}</p>
    <ul class="space-y-3">
      <li
        v-for="(parcela, indice) in parcelas"
        :key="parcela.parcelaId"
        class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="font-medium wrap-break-word">{{ parcela.codigo }} · {{ parcela.nombre }}</p>
            <p class="text-xs text-tierra-600 dark:text-tierra-300">Hoy en el origen: {{ mostrar(parcela.areaM2) }}</p>
          </div>
          <div class="flex gap-2">
            <BotonBase variante="secundario" pequeno @click="entera(indice)">Pasa entera</BotonBase>
            <BotonBase v-if="parcela.cifra !== ''" variante="fantasma" pequeno @click="ninguna(parcela)">
              No pasa
            </BotonBase>
          </div>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CampoTexto
            v-model="parcela.cifra"
            :etiqueta="`Área que pasa de ${parcela.codigo}`"
            tipo="number"
            paso="any"
            :error="errorDe(indice, 'cantidad')"
          />
          <CampoSelector
            v-model="parcela.unidad"
            etiqueta="Unidad"
            :opciones="unidades"
            :error="errorDe(indice, 'unidad')"
          />
        </div>
        <CampoTexto
          v-if="parcela.unidad === 'cuerda'"
          v-model="parcela.varasPorLadoDeCuerda"
          etiqueta="Varas por lado de la cuerda"
          tipo="number"
          requerido
          :error="errorDe(indice, 'varasPorLadoDeCuerda')"
        />
        <CalculadoraDeSuperficie v-if="parcela.cifra !== ''" :total="vistaDe(parcela)" :util="SIN_UTIL" />
      </li>
    </ul>
    <p class="text-sm font-medium" aria-live="polite">
      <template v-if="resumen.porcentaje">
        Pasa el {{ resumen.porcentaje }} % del área del origen
        <span v-if="resumen.pendientes" class="font-normal text-tierra-600 dark:text-tierra-300">
          ({{ resumen.pendientes }} parcela sin completar)
        </span>
      </template>
      <span v-else class="font-normal text-tierra-600 dark:text-tierra-300">
        Escriba el área de las parcelas que pasan al ciclo nuevo; las demás se quedan en el origen.
      </span>
    </p>
  </div>
</template>
