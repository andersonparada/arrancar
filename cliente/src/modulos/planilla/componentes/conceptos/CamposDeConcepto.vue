<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { OPCIONES_DE_FORMA, type EdicionDeConcepto } from '../../composables/conceptos/edicion-de-concepto';
import { NOMBRES_DE_TIPO, opcionesDeNaturaleza, tipoDeNaturaleza } from '../../composables/conceptos/naturalezas';
import { AYUDA_DE_AJUSTE_DE_NETO } from '../../composables/planillas/edicion-de-ajuste';
import type { Concepto, FormaDeCalculo } from '../../servicios/conceptos.api';
import CamposDeCalculoDeConcepto from './CamposDeCalculoDeConcepto.vue';

/** Los campos del concepto; los usa el formulario en página. */
const props = defineProps<{ errores: Record<string, string>; catalogo: Concepto[] }>();
const edicion = defineModel<EdicionDeConcepto>({ required: true });

const esDeSistema = computed(() => edicion.value.claveDeSistema !== null);
const otros = computed(() => props.catalogo.filter((concepto) => concepto.id !== edicion.value.id));
const naturalezas = computed(() => opcionesDeNaturaleza(edicion.value.naturaleza));
const tipoElegido = computed(() => tipoDeNaturaleza(edicion.value.naturaleza));
const formas = computed(() =>
  (Object.entries(OPCIONES_DE_FORMA) as [FormaDeCalculo, string][])
    .filter(([forma]) => forma !== 'sistema' || edicion.value.formaDeCalculo === 'sistema')
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
</script>

<template>
  <div class="space-y-4">
    <p
      v-if="esDeSistema"
      class="rounded-lg bg-campo-50 p-3 text-sm text-campo-900 dark:bg-campo-900/30 dark:text-campo-100"
    >
      Este concepto lo pone la ley y lo calcula el sistema: se pueden cambiar su nombre, su código, su lugar en el
      recibo y si se imprime.
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.codigo"
        etiqueta="Código"
        requerido
        sin-correccion
        :longitud-maxima="16"
        ayuda="Mayúsculas, números y guion bajo (SUELDO, BONO_ASISTENCIA). Las fórmulas lo nombran así."
        :error="errores.codigo"
      />
      <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :longitud-maxima="80" :error="errores.nombre" />
    </div>
    <CampoTexto
      v-model="edicion.nombreEnRecibo"
      etiqueta="Nombre en el recibo"
      :longitud-maxima="40"
      ayuda="Si lo deja vacío, el recibo usa el nombre."
      :error="errores.nombreEnRecibo"
    />
    <CampoSelector
      v-model="edicion.naturaleza"
      etiqueta="Naturaleza"
      requerido
      :deshabilitado="esDeSistema"
      :opciones="naturalezas"
      texto-vacio="Elija la naturaleza"
      :error="errores.naturaleza"
    />
    <p v-if="tipoElegido" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Tipo: {{ NOMBRES_DE_TIPO[tipoElegido].toLowerCase() }}. La naturaleza decide lo que el concepto afecta (IGSS, ISR,
      prestaciones).
    </p>
    <p v-if="edicion.naturaleza === 'ajuste_de_neto'" class="text-xs text-tierra-700 dark:text-tierra-200" role="note">
      {{ AYUDA_DE_AJUSTE_DE_NETO }}
    </p>
    <CampoSelector
      v-model="edicion.formaDeCalculo"
      etiqueta="Cómo se calcula"
      requerido
      :deshabilitado="esDeSistema"
      :opciones="formas"
      :error="errores.formaDeCalculo"
    />
    <CamposDeCalculoDeConcepto v-if="!esDeSistema" v-model="edicion" :errores="errores" :otros="otros" />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.ordenEnRecibo"
        etiqueta="Lugar en el recibo"
        tipo="number"
        ayuda="El menor sale primero, dentro de su tipo."
        :error="errores.ordenEnRecibo"
      />
      <div class="space-y-3 sm:pt-6">
        <CampoInterruptor v-model="edicion.imprimir" etiqueta="Sale en el recibo" />
        <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
      </div>
    </div>
  </div>
</template>
