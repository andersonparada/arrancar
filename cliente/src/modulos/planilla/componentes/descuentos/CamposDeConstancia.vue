<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { computed, watch } from 'vue';
import { Info } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  AYUDA_DE_DOCUMENTO_DE_ANULADO,
  ayudaDeSubtipo,
  NOMBRES_DE_CONSTANCIA,
  NOMBRES_DE_SUBTIPO,
  conTipoParaElSubtipo,
  etiquetaDelNumero,
  subtiposPosibles,
  tiposDeConstanciaDe,
  type EdicionDeConstancia,
} from '../../composables/descuentos/constancia-de-descuento';
import type { SubtipoDeDeuda } from '../../servicios/descuentos.tipos';

/** De qué es una deuda con el patrono y el documento que la respalda; lo que pide cada subtipo lo explica el texto. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<
  EdicionDeConstancia & { copiaDeAnulado?: boolean; subtipoOriginal?: SubtipoDeDeuda | null }
>({ required: true });

const subtipos = computed(() => [
  { valor: null, texto: 'Elija de qué es la deuda' },
  ...subtiposPosibles(edicion.value.subtipoOriginal ?? null).map((valor) => ({
    valor,
    texto: NOMBRES_DE_SUBTIPO[valor],
  })),
]);
const tipos = computed(() =>
  tiposDeConstanciaDe(edicion.value.subtipoDeDeuda).map((valor) => ({ valor, texto: NOMBRES_DE_CONSTANCIA[valor] })),
);
watch(
  () => edicion.value.subtipoDeDeuda,
  () => (edicion.value = conTipoParaElSubtipo(edicion.value)),
);
const sesion = usarSesion();
const activos = { bancos: sesion.moduloActivo('bancos'), contabilidad: sesion.moduloActivo('contabilidad') };
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">De qué es la deuda y su documento</legend>
    <CampoSelector
      v-model="edicion.subtipoDeDeuda"
      etiqueta="La deuda es de"
      requerido
      :opciones="subtipos"
      :error="errores.subtipoDeDeuda"
    />
    <p
      v-if="edicion.subtipoDeDeuda"
      class="flex gap-2 rounded-xl bg-tierra-50 p-3 text-sm text-tierra-700 dark:bg-tierra-800/60 dark:text-tierra-200"
    >
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {{ ayudaDeSubtipo(edicion.subtipoDeDeuda, activos) }}
    </p>
    <template v-if="edicion.subtipoDeDeuda">
      <CampoSelector
        v-if="tipos.length > 1"
        v-model="edicion.constanciaTipo"
        etiqueta="Documento que la respalda"
        requerido
        :opciones="tipos"
        :error="errores.constanciaTipo"
      />
      <p v-else class="text-sm">
        Documento que la respalda: <strong>{{ NOMBRES_DE_CONSTANCIA[tipos[0]!.valor] }}</strong>
      </p>
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.constanciaNumero"
          :etiqueta="etiquetaDelNumero(edicion.constanciaTipo)"
          :longitud-maxima="60"
          :error="errores.constanciaNumero"
        />
        <CampoTexto
          v-model="edicion.constanciaFecha"
          etiqueta="Fecha del documento"
          tipo="date"
          :error="errores.constanciaFecha"
        />
      </div>
      <p
        v-if="edicion.copiaDeAnulado"
        class="flex gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="note"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ AYUDA_DE_DOCUMENTO_DE_ANULADO }}
      </p>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Guarde el documento firmado en su archivo: aquí queda su número y su fecha.
      </p>
    </template>
  </fieldset>
</template>
