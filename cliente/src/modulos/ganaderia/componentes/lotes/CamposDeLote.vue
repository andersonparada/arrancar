<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { finalidadesPara, type EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { especieConCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import { avisoDeEspecie, opcionesDeEspecie, type Especie } from '../../composables/especies';
import { ayudaDeGananciaDiaria } from '../../composables/textos-por-especie';
import CampoDeInstalacion from './CampoDeInstalacion.vue';
import CamposDeManejo from './CamposDeManejo.vue';
import type { InstalacionParaElegir } from '../../servicios/catalogos.api';

/**
 * Los campos del lote. La finca y la especie se eligen al registrar y ya no cambian (los animales del lote son de esa
 * finca y de esa especie); las metas son opcionales y, con alguna, el lote es un plan de levante.
 */
const props = defineProps<{
  errores: Record<string, string>;
  fincas: OpcionDeRegistro[];
  habilitadas: Especie[];
  unidad: UnidadDePeso;
  terceros: OpcionDeRegistro[];
  instalaciones: InstalacionParaElegir[];
}>();
const edicion = defineModel<EdicionDeLote>({ required: true });

const errorDePesoMeta = (escrito: string) => errorDeCifra(escrito, 2);
const errorDeGananciaMeta = (escrito: string) => errorDeCifra(escrito, 3);
const esNuevo = computed(() => edicion.value.id === null);
const especies = computed(() => opcionesDeLista(opcionesDeEspecie(props.habilitadas, edicion.value.especie), false));
const nombreDeFinca = computed(
  () => props.fincas.find((finca) => finca.valor === edicion.value.localidadId)?.texto ?? '',
);
</script>

<template>
  <div class="space-y-6">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.codigo"
        etiqueta="Código"
        ayuda="Una clave corta y única, como L-01."
        :longitud-maxima="20"
        sin-correccion
        requerido
        :error="errores.codigo"
      />
      <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :longitud-maxima="120" :error="errores.nombre" />
      <template v-if="esNuevo">
        <CampoSelector
          v-model="edicion.localidadId"
          etiqueta="Finca"
          :opciones="fincas"
          requerido
          :error="errores.localidadId"
        />
        <CampoSelector
          v-model="edicion.especie"
          etiqueta="Especie"
          :opciones="especies"
          requerido
          :error="errores.especie"
        />
      </template>
      <p v-else class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300">
        Finca {{ nombreDeFinca }}: la finca y la especie de un lote no se cambian.
      </p>
      <CampoSelector
        v-model="edicion.finalidad"
        etiqueta="Finalidad"
        :opciones="opcionesDeLista(finalidadesPara(edicion.especie, edicion.finalidad), false)"
        requerido
        :error="errores.finalidad"
      />
      <CampoTexto
        v-model="edicion.fechaDeInicio"
        etiqueta="Fecha de inicio"
        tipo="date"
        requerido
        :error="errores.fechaDeInicio"
      />
      <CampoDeInstalacion v-model="edicion" :instalaciones="instalaciones" :error="errores.instalacionId" />
    </div>

    <p v-if="avisoDeEspecie(edicion.especie)" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
      {{ avisoDeEspecie(edicion.especie) }}
    </p>

    <CamposDeManejo
      v-if="especieConCabezas(edicion.especie)"
      v-model="edicion"
      :errores="errores"
      :terceros="terceros"
    />

    <fieldset class="space-y-3">
      <legend class="font-medium">Plan de levante (opcional)</legend>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Si pone al menos una meta, el lote se sigue como plan de levante.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoNumero
          v-model="edicion.pesoMeta"
          :etiqueta="`Peso meta (${unidad})`"
          :revisar="errorDePesoMeta"
          paso="any"
          modo-de-entrada="decimal"
          :error="errores.pesoMetaKg"
        />
        <CampoNumero
          v-model="edicion.gdpMeta"
          :etiqueta="`Ganancia diaria meta (${unidad} por día)`"
          :revisar="errorDeGananciaMeta"
          paso="any"
          modo-de-entrada="decimal"
          :ayuda="ayudaDeGananciaDiaria(edicion.especie, unidad)"
          :error="errores.gdpMetaKg"
        />
        <CampoTexto
          v-model="edicion.fechaObjetivo"
          etiqueta="Fecha objetivo"
          tipo="date"
          :error="errores.fechaObjetivo"
        />
      </div>
    </fieldset>

    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones"
      multilinea
      contar
      :longitud-maxima="500"
      :error="errores.observaciones"
    />
  </div>
</template>
