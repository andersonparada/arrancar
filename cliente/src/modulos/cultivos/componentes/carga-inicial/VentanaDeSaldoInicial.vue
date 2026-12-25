<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDeLaSuma } from '@/modulos/core/utilidades/texto-de-la-suma';
import { cargadoAparte, totalEscrito, type EdicionDeSaldo } from '../../composables/carga-inicial/edicion-de-saldo';
import {
  anoteLoQueFaltaPorCosechar,
  RESTE_LO_QUE_YA_SALIO,
} from '../../composables/carga-inicial/textos-de-lo-gastado';
import type { SaldoInicialDelCiclo } from '../../servicios/carga-inicial.api';
import ComprasAnteriores from './ComprasAnteriores.vue';

/** Anotar o corregir lo ya gastado: un monto por rubro (vacío si no hubo), con el total a la vista. */
const props = defineProps<{
  lectura: SaldoInicialDelCiclo;
  errores: Record<string, string>;
  enviando: boolean;
  ciclo: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeSaldo>({ required: true });
const titulo = computed(() => (edicion.value.modo === 'corregir' ? 'Corregir lo ya gastado' : 'Lo ya gastado'));
const ayudaDe = (rubroId: string, inactivo: boolean): string | undefined => {
  if (inactivo) return 'Rubro inactivo: deje el monto vacío.';
  const aparte = cargadoAparte(props.lectura, rubroId);
  return aparte ? `Ya hay ${formatearMonto(aparte)} cargado aparte: no lo sume.` : undefined;
};
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" ancha @cerrar="emit('cerrar')">
    <form id="form-saldo-inicial" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm">
        Lo gastado en «{{ ciclo }}» antes de empezar a usar Arrancar, sumado por rubro. Deje vacío lo que no hubo.
      </p>
      <div class="space-y-2 rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="note">
        <p class="font-medium">{{ RESTE_LO_QUE_YA_SALIO }}</p>
        <p>{{ anoteLoQueFaltaPorCosechar(lectura.fechaDeInicio) }}</p>
      </div>
      <CampoTexto
        v-model="edicion.fechaDeCorte"
        etiqueta="Gastado hasta el día"
        tipo="date"
        requerido
        :maximo="lectura.corteEsperado ?? undefined"
        ayuda="Normalmente, el día anterior a que la empresa empezó."
        :error="errores.fechaDeCorte"
      />
      <ComprasAnteriores :lectura="lectura" />
      <fieldset class="grid gap-3 sm:grid-cols-2">
        <legend class="sr-only">Lo gastado por rubro, en quetzales</legend>
        <CampoTexto
          v-for="renglon in edicion.renglones"
          :key="renglon.rubroId"
          v-model="renglon.monto"
          :etiqueta="renglon.nombre"
          tipo="number"
          paso="any"
          :revisar="(escrito) => errorDeMonto(escrito)"
          :ayuda="ayudaDe(renglon.rubroId, renglon.inactivo)"
        />
      </fieldset>
      <p class="text-base font-semibold tabular-nums" role="status">
        Total: {{ textoDeLaSuma(totalEscrito(edicion.renglones)) }}
      </p>
      <CampoTexto
        v-if="edicion.modo === 'corregir'"
        v-model="edicion.motivo"
        etiqueta="Motivo de la corrección"
        multilinea
        requerido
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo: «Faltaban los fletes» o «Un cero de más»."
        :error="errores.motivo"
      />
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No guardar</BotonBase>
      <BotonBase tipo="submit" form="form-saldo-inicial" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
