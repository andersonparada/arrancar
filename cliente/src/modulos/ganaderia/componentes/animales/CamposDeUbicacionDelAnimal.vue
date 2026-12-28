<script setup lang="ts">
import { computed, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { cambioLaClase, hoyEnIso, type EdicionDeAnimal } from '../../composables/animales/edicion-de-animal';
import { opcionesDePotreros } from '../../composables/animales/opciones-de-animal';
import {
  categoriasPara,
  NOMBRES_DE_ORIGEN,
  propositosPara,
  nombreDeCategoria,
  opcionDeProponerCategoria,
} from '../../composables/animales/textos-de-animales';
import { ayudaDeCategoria } from '../../composables/textos-por-especie';
import type { PotreroParaElegir } from '../../servicios/catalogos.api';
import CampoDePotrero from '../potreros/CampoDePotrero.vue';

/** Dónde está el animal, para qué se maneja y desde cuándo está en el hato. */
const props = defineProps<{
  errores: Record<string, string>;
  fincas: OpcionDeRegistro[];
  potreros: PotreroParaElegir[];
  esNuevo: boolean;
}>();
const edicion = defineModel<EdicionDeAnimal>({ required: true });

const ORIGENES = { inventario_inicial: NOMBRES_DE_ORIGEN.inventario_inicial, otra: NOMBRES_DE_ORIGEN.otra };
const potrerosParaElegir = computed(() => opcionesDePotreros(props.potreros, edicion.value.localidadId));
const hayQueElegirCategoria = computed(() => !props.esNuevo && cambioLaClase(edicion.value));
const categorias = computed(() =>
  categoriasPara(edicion.value.especie, edicion.value.sexo).map((valor) => ({
    valor: valor as string | null,
    texto: nombreDeCategoria(valor),
  })),
);
const categoriasParaElegir = computed(() =>
  hayQueElegirCategoria.value
    ? [{ valor: null, texto: 'Elija una opción' }, ...categorias.value]
    : [{ valor: null, texto: opcionDeProponerCategoria(edicion.value.especie) }, ...categorias.value],
);

// El potrero es de una finca, y la categoría es de una especie y un sexo: al cambiarlos, lo elegido ya no vale.
watch(
  () => edicion.value.localidadId,
  () => (edicion.value.parcelaId = null),
);
watch(categorias, (opciones) => {
  if (!opciones.some((opcion) => opcion.valor === edicion.value.categoria)) edicion.value.categoria = null;
});
</script>

<template>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <template v-if="esNuevo">
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Finca"
        :opciones="fincas"
        requerido
        :error="errores.localidadId"
      />
      <CampoDePotrero
        v-model="edicion.parcelaId"
        etiqueta="Potrero"
        :opciones="potrerosParaElegir"
        :hay-finca="!!edicion.localidadId"
        :error="errores.parcelaId"
      />
      <CampoSelector
        v-model="edicion.proposito"
        etiqueta="Propósito"
        :opciones="opcionesDeLista(propositosPara(edicion.especie, edicion.proposito), false)"
        requerido
        :error="errores.proposito"
      />
    </template>
    <CampoSelector
      v-if="esNuevo || hayQueElegirCategoria"
      v-model="edicion.categoria"
      etiqueta="Categoría"
      :ayuda="ayudaDeCategoria(edicion.especie, edicion.sexo)"
      :opciones="categoriasParaElegir"
      :requerido="hayQueElegirCategoria"
      :error="errores.categoria"
    />
    <p v-if="hayQueElegirCategoria" class="text-sm text-amber-700 sm:col-span-2 dark:text-amber-400" role="status">
      Al cambiar la especie o el sexo, la categoría que tenía puede ya no corresponder: elija la nueva.
    </p>
    <CampoTexto
      v-model="edicion.fechaDeAlta"
      etiqueta="Fecha de alta"
      tipo="date"
      :maximo="hoyEnIso()"
      requerido
      :error="errores.fechaDeAlta"
    />
    <CampoSelector
      v-if="esNuevo"
      v-model="edicion.origen"
      etiqueta="Origen"
      :opciones="opcionesDeLista(ORIGENES, false)"
      :error="errores.origen"
    />
    <CampoTexto
      v-model="edicion.detalleDeOrigen"
      class="sm:col-span-2"
      etiqueta="Detalle del origen"
      ayuda="De dónde vino, si es una alta nueva."
      :longitud-maxima="200"
      :error="errores.detalleDeOrigen"
    />
  </div>
</template>
