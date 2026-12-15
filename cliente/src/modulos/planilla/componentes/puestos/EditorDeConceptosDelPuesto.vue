<script setup lang="ts">
import { computed, ref } from 'vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { etiquetaDelValor } from '../../composables/conceptos/edicion-de-concepto';
import {
  conceptoEnEdicionDe,
  conceptosParaSumar,
  type ConceptoEnEdicion,
} from '../../composables/puestos/edicion-de-puesto';
import {
  conceptoDeCondicionNuevo,
  conceptosParaSumarEnCondicion,
  esEspecie,
} from '../../composables/trabajadores/conceptos-de-condicion';
import { errorDelConcepto, erroresGeneralesDeConceptos } from '../../composables/puestos/errores-de-conceptos';
import type { Concepto } from '../../servicios/conceptos.api';
import type { ConceptoDeSistemaDelPuesto } from '../../servicios/puestos.api';

/**
 * Los conceptos que el puesto propone con su valor. Los que pone el motor (bonificación, séptimo, asueto) se ven de
 * solo lectura. Sin `planilla.montos.ver` se ven los conceptos, pero no sus valores.
 */
const props = defineProps<{
  catalogo: Concepto[];
  deSistema: ConceptoDeSistemaDelPuesto[];
  verMontos: boolean;
  proponiendo: boolean;
  errores?: Record<string, string>;
  /** En la condición de una persona también se suman la especie (con su consentimiento) y el ISR retenido. */
  deCondicion?: boolean;
  /** La actividad de la condición: los alimentos del campo solo se ofrecen en la agrícola. */
  actividad?: string | null;
}>();
const conceptos = defineModel<ConceptoEnEdicion[]>({ required: true });

const erroresGenerales = computed(() => erroresGeneralesDeConceptos(props.errores ?? {}, props.verMontos));
const elegido = ref<string | null>(null);
const porSumar = computed(() =>
  props.deCondicion
    ? conceptosParaSumarEnCondicion(props.catalogo, conceptos.value, props.actividad ?? null)
    : conceptosParaSumar(props.catalogo, conceptos.value),
);
const deEspecie = (conceptoId: string): boolean => {
  const concepto = props.catalogo.find((candidato) => candidato.id === conceptoId);
  return props.deCondicion === true && concepto !== undefined && esEspecie(concepto);
};
const opciones = computed(() => [
  { valor: null, texto: porSumar.value.length ? 'Elija un concepto' : 'No hay más conceptos para sumar' },
  ...porSumar.value.map((concepto) => ({ valor: concepto.id, texto: `${concepto.nombre} (${concepto.codigo})` })),
]);
const etiquetaDelValorDe = (conceptoId: string): string => {
  const forma = props.catalogo.find((concepto) => concepto.id === conceptoId)?.formaDeCalculo;
  return forma ? etiquetaDelValor(forma) : 'Valor (Q)';
};

function sumar(): void {
  const concepto = porSumar.value.find((candidato) => candidato.id === elegido.value);
  if (concepto)
    conceptos.value = [...conceptos.value, conceptoDeCondicionNuevo(conceptoEnEdicionDe(concepto), concepto)];
  elegido.value = null;
}

const quitar = (conceptoId: string): void => {
  conceptos.value = conceptos.value.filter((concepto) => concepto.conceptoId !== conceptoId);
};
</script>

<template>
  <div class="space-y-4">
    <p v-if="proponiendo" class="text-sm text-tierra-500" role="status">Buscando los conceptos de este tipo de pago…</p>
    <p v-else-if="!conceptos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Sin conceptos por ahora. Sume los que se pagan siempre.
    </p>
    <p v-for="mensaje in erroresGenerales" :key="mensaje" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ mensaje }}
    </p>
    <ul v-if="conceptos.length" class="space-y-3" aria-label="Conceptos del puesto">
      <li
        v-for="(concepto, indice) in conceptos"
        :key="concepto.conceptoId"
        class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="min-w-0 font-medium">
            {{ concepto.nombre }}
            <span class="text-xs text-tierra-600 dark:text-tierra-300">{{ concepto.codigo }}</span>
          </p>
          <BotonBase
            variante="fantasma"
            pequeno
            :icono="Trash2"
            :aria-label="`Quitar ${concepto.nombre}`"
            @click="quitar(concepto.conceptoId)"
          />
        </div>
        <div v-if="verMontos" class="mt-2 grid gap-3 sm:grid-cols-2">
          <CampoTexto
            v-model="concepto.valor"
            :etiqueta="etiquetaDelValorDe(concepto.conceptoId)"
            modo-de-entrada="decimal"
            sin-correccion
            :error="errorDelConcepto(errores ?? {}, indice, 'valor')"
            ayuda="Si lo deja vacío se usa el valor del concepto."
          />
          <CampoTexto
            v-model="concepto.cantidad"
            etiqueta="Cantidad (opcional)"
            modo-de-entrada="decimal"
            sin-correccion
            :error="errorDelConcepto(errores ?? {}, indice, 'cantidad')"
            ayuda="Días, horas o unidades que se pagan de forma habitual."
          />
        </div>
        <CampoTexto
          v-if="deEspecie(concepto.conceptoId)"
          v-model="concepto.consentimientoEn"
          class="mt-3"
          tipo="date"
          etiqueta="Fecha en que la persona aceptó recibirlo en especie"
          requerido
          :error="errores?.[`conceptos.${indice}.consentimientoEn`]"
          ayuda="Es obligatoria: sin el consentimiento escrito de la persona, el pago en especie no vale."
        />
      </li>
    </ul>

    <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div class="sm:flex-1">
        <CampoSelector v-model="elegido" etiqueta="Sumar un concepto" :opciones="opciones" />
      </div>
      <BotonBase variante="secundario" :icono="Plus" :deshabilitado="elegido === null" @click="sumar">Sumar</BotonBase>
    </div>

    <div v-if="deSistema.length" class="rounded-xl bg-tierra-50 p-3 text-sm dark:bg-tierra-900/40">
      <p class="font-medium">Los pone el sistema al calcular</p>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">La lista exacta se confirma al guardar el puesto.</p>
      <ul class="mt-1 list-inside list-disc text-tierra-700 dark:text-tierra-200">
        <li v-for="concepto in deSistema" :key="concepto.claveDeSistema">{{ concepto.nombre }}</li>
      </ul>
    </div>
  </div>
</template>
