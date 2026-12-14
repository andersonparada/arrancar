<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { insertarEnFormula } from '../../composables/conceptos/edicion-de-formula';
import { usarPruebaDeFormula } from '../../composables/conceptos/usar-prueba-de-formula';
import {
  AYUDA_DE_FORMULA,
  FUNCIONES_DE_FORMULA,
  LIMITE_DE_FORMULA,
  PARAMETROS_DE_FORMULA,
  VARIABLES_DE_FORMULA,
  type ElementoDeFormula,
} from '../../composables/conceptos/vocabulario-de-formula';
import PanelDePruebaDeFormula from './PanelDePruebaDeFormula.vue';

/** Escribir la fórmula del concepto con ayuda para nombrar datos, cifras de ley y otros conceptos, y probarla. */
const props = defineProps<{
  error?: string;
  /** Los otros conceptos que la fórmula puede nombrar por su código. */
  conceptos: { codigo: string; nombre: string }[];
}>();
const texto = defineModel<string>({ required: true });

const porTexto = (a: { texto: string }, b: { texto: string }) => a.texto.localeCompare(b.texto, 'es');
const comoOpciones = (lista: ElementoDeFormula[]) =>
  lista
    .map((elemento) => ({ valor: elemento.texto, texto: `${elemento.texto} · ${elemento.descripcion}` }))
    .sort(porTexto);

const opcionesDeDatos = comoOpciones(VARIABLES_DE_FORMULA);
const opcionesDeCifras = comoOpciones(PARAMETROS_DE_FORMULA);
const opcionesDeConceptos = computed(() =>
  props.conceptos
    .map((concepto) => ({ valor: concepto.codigo, texto: `${concepto.nombre} (${concepto.codigo})` }))
    .sort(porTexto),
);

const prueba = usarPruebaDeFormula(toRef(texto));

/** Un selector que inserta lo elegido en la fórmula y vuelve a quedar sin elegir, listo para otra inserción. */
function usarInsercion() {
  const elegido = ref<string | null>(null);
  watch(elegido, (valor) => {
    if (valor === null) return;
    texto.value = insertarEnFormula(texto.value, valor);
    elegido.value = null;
  });
  return elegido;
}
const dato = usarInsercion();
const cifra = usarInsercion();
const otroConcepto = usarInsercion();
</script>

<template>
  <div class="space-y-3">
    <div @keydown.enter.prevent="prueba.probar">
      <CampoTexto
        v-model="texto"
        etiqueta="Fórmula"
        requerido
        multilinea
        sin-correccion
        contar
        :longitud-maxima="LIMITE_DE_FORMULA"
        :ayuda="AYUDA_DE_FORMULA"
        :error="error"
        placeholder="min(salario_base * 0.10, 500)"
      />
    </div>

    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Funciones">
      <BotonBase
        v-for="funcion in FUNCIONES_DE_FORMULA"
        :key="funcion.texto"
        variante="secundario"
        pequeno
        :title="funcion.descripcion"
        @click="texto = insertarEnFormula(texto, funcion.texto)"
      >
        {{ funcion.texto }}
      </BotonBase>
    </div>

    <div class="grid gap-3 sm:grid-cols-3">
      <CampoSelector
        v-model="dato"
        etiqueta="Agregar un dato del trabajador o del período"
        :opciones="opcionesDeDatos"
        texto-vacio="Elegir…"
      />
      <CampoSelector
        v-model="cifra"
        etiqueta="Agregar una cifra de ley"
        :opciones="opcionesDeCifras"
        texto-vacio="Elegir…"
      />
      <CampoSelector
        v-model="otroConcepto"
        etiqueta="Agregar otro concepto"
        :opciones="opcionesDeConceptos"
        texto-vacio="Elegir…"
      />
    </div>

    <PanelDePruebaDeFormula
      v-model="prueba.valores.value"
      :campos="prueba.campos.value"
      :resultado="prueba.resultado.value"
      :error="prueba.error.value"
      :probando="prueba.probando.value"
      @probar="prueba.probar"
    />
  </div>
</template>
