<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { textosDelPadre } from '../../composables/textos-por-especie';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import type { Especie } from '../../composables/especies';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { ActividadDeManga } from '../../composables/reproduccion/actividades-de-manga';
import { pideDiasDeGestacion } from '../../composables/reproduccion/edicion-de-diagnostico';
import type { EdicionDeActividad } from '../../composables/reproduccion/captura-de-actividad';
import {
  admiteTipoDeServicio,
  NOMBRES_DE_METODO_DE_DIAGNOSTICO,
  NOMBRES_DE_RESULTADO,
  opcionesDeBotones,
  opcionesDeTipoDeServicio,
} from '../../composables/reproduccion/textos-de-reproduccion';
import SelectorDeAnimal from '../animales/SelectorDeAnimal.vue';
import SelectorDeMetodo from '../pesos/SelectorDeMetodo.vue';
import SelectorDeOpciones from '../reproduccion/SelectorDeOpciones.vue';

/** Lo que se llena por cada animal según la actividad de la manga. */
const props = defineProps<{
  actividad: ActividadDeManga;
  unidad: string;
  /** La del animal elegido, si se sabe. */
  especie?: Especie;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeActividad>({ required: true });
const RESULTADOS = opcionesDeBotones(NOMBRES_DE_RESULTADO);
const METODOS = opcionesDeBotones(NOMBRES_DE_METODO_DE_DIAGNOSTICO);
const especies = usarEspeciesHabilitadas();
// La elección se conserva de un animal a otro: la que no vale para este vuelve a monta natural, a la vista.
watchEffect(() => {
  if (!admiteTipoDeServicio(edicion.value.tipoDeServicio, props.especie))
    edicion.value.tipoDeServicio = 'monta_natural';
});
const tipos = computed(() => opcionesDeTipoDeServicio(props.especie));
const padre = computed(() => textosDelPadre(props.especie ? [props.especie] : especies.value));
</script>

<template>
  <div class="space-y-4">
    <template v-if="actividad === 'servicios'">
      <SelectorDeOpciones
        v-model="edicion.tipoDeServicio"
        leyenda="Tipo de servicio"
        nombre="tipo-de-servicio-de-la-manga"
        :opciones="tipos"
      />
      <SelectorDeAnimal
        v-model="edicion.toroId"
        :etiqueta="padre.delHato"
        sexo="macho"
        texto-actual=""
        :error="errores.toroId"
      />
      <CampoTexto
        v-model="edicion.toroExterno"
        :etiqueta="padre.ajeno"
        :longitud-maxima="120"
        :error="errores.toroExterno"
      />
    </template>

    <template v-else-if="actividad === 'palpacion'">
      <SelectorDeOpciones
        v-model="edicion.resultado"
        leyenda="Resultado"
        nombre="resultado-de-la-manga"
        :opciones="RESULTADOS"
        :error="errores.resultado"
      />
      <CampoTexto
        v-if="pideDiasDeGestacion(edicion.resultado)"
        v-model="edicion.diasDeGestacion"
        etiqueta="Días de gestación"
        modo-de-entrada="numeric"
        sin-correccion
        :error="errores.diasDeGestacion"
      />
      <SelectorDeOpciones
        v-model="edicion.metodoDeDiagnostico"
        leyenda="Cómo se revisó"
        nombre="metodo-de-diagnostico-de-la-manga"
        :opciones="METODOS"
      />
    </template>

    <template v-else-if="actividad === 'destete'">
      <CampoTexto
        v-model="edicion.peso"
        :etiqueta="`Peso al destete (${unidad}, opcional)`"
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores.pesoKg"
      />
      <SelectorDeMetodo v-if="edicion.peso.trim()" v-model="edicion.metodoDePeso" nombre="metodo-de-peso-del-destete" />
    </template>

    <CampoTexto
      v-else-if="actividad === 'aretear'"
      v-model="edicion.arete"
      etiqueta="Número del arete"
      modo-de-entrada="numeric"
      :longitud-maxima="20"
      sin-correccion
      :error="errores.nuevo"
    />
  </div>
</template>
