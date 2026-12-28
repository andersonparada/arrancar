<script setup lang="ts">
import { ayudaDelArete } from '../../composables/animales/textos-de-animales';
import { computed, watch } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAnimal } from '../../composables/animales/edicion-de-animal';
import { opcionesDeRazas } from '../../composables/animales/opciones-de-animal';
import { NOMBRES_DE_SEXO } from '../../composables/animales/textos-de-animales';
import { avisoDeEspecie, conRasgo, opcionesDeEspecie } from '../../composables/especies';
import { ayudaDelDetalleDeRaza, ayudaDelPadreExterno } from '../../composables/textos-por-especie';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import type { RazaParaElegir } from '../../servicios/catalogos.api';
import SelectorDeAnimal from './SelectorDeAnimal.vue';

/** Qué es el animal: sus números, su especie, sexo, raza, nacimiento y padres. */
const props = defineProps<{ errores: Record<string, string>; razas: RazaParaElegir[]; esNuevo: boolean }>();
const edicion = defineModel<EdicionDeAnimal>({ required: true });
const habilitadas = usarEspeciesHabilitadas();

const SEXOS = Object.entries(NOMBRES_DE_SEXO).map(([valor, texto]) => ({ valor, texto }));
const especies = computed(() =>
  Object.entries(opcionesDeEspecie(conRasgo(habilitadas.value, 'porAnimal'), edicion.value.claseOriginal?.especie)).map(
    ([valor, texto]) => ({ valor, texto }),
  ),
);
const razasParaElegir = computed(() => opcionesDeRazas(props.razas, edicion.value.especie));

// Una raza es de una especie: si al cambiarla la raza elegida es de otra, ya no vale.
watch(
  () => edicion.value.especie,
  (especie) => {
    const raza = props.razas.find((candidata) => candidata.id === edicion.value.razaId);
    if (raza && raza.especie !== especie) edicion.value.razaId = null;
  },
);
</script>

<template>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <template v-if="esNuevo">
      <CampoTexto
        v-model="edicion.arete"
        etiqueta="Arete"
        :ayuda="ayudaDelArete(edicion.especie)"
        :longitud-maxima="20"
        sin-correccion
        :error="errores.arete"
      />
      <CampoTexto
        v-model="edicion.diio"
        etiqueta="DIIO"
        ayuda="El arete oficial del MAGA, si lo tiene."
        modo-de-entrada="numeric"
        :longitud-maxima="15"
        :error="errores.diio"
      />
    </template>
    <p v-else class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300">
      El arete y el DIIO se cambian desde la ficha del animal, con su motivo.
    </p>
    <CampoTexto
      v-model="edicion.nombre"
      class="sm:col-span-2"
      etiqueta="Nombre"
      :longitud-maxima="60"
      :error="errores.nombre"
    />
    <CampoSelector
      v-model="edicion.especie"
      etiqueta="Especie"
      :opciones="especies"
      requerido
      :error="errores.especie"
    />
    <CampoSelector v-model="edicion.sexo" etiqueta="Sexo" :opciones="SEXOS" requerido :error="errores.sexo" />
    <p v-if="avisoDeEspecie(edicion.especie)" class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300">
      {{ avisoDeEspecie(edicion.especie) }}
    </p>
    <CampoInterruptor v-model="edicion.castrado" etiqueta="Castrado" />
    <CampoSelector v-model="edicion.razaId" etiqueta="Raza" :opciones="razasParaElegir" :error="errores.razaId" />
    <CampoTexto
      v-model="edicion.detalleDeRaza"
      etiqueta="Detalle de la raza"
      :ayuda="ayudaDelDetalleDeRaza(edicion.especie)"
      :longitud-maxima="80"
      :error="errores.detalleDeRaza"
    />
    <CampoTexto
      v-model="edicion.registroGenealogico"
      etiqueta="Registro genealógico"
      :longitud-maxima="60"
      :error="errores.registroGenealogico"
    />
    <CampoTexto
      v-model="edicion.fechaDeNacimiento"
      etiqueta="Fecha de nacimiento"
      tipo="date"
      :error="errores.fechaDeNacimiento"
    />
    <CampoInterruptor
      v-if="edicion.fechaDeNacimiento"
      v-model="edicion.nacimientoEstimado"
      etiqueta="La fecha es estimada"
    />
    <SelectorDeAnimal
      v-model="edicion.madreId"
      etiqueta="Madre"
      sexo="hembra"
      :texto-actual="edicion.madreTexto"
      :error="errores.madreId"
    />
    <SelectorDeAnimal
      v-model="edicion.padreId"
      etiqueta="Padre (del hato)"
      sexo="macho"
      :texto-actual="edicion.padreTexto"
      :error="errores.padreId"
    />
    <CampoTexto
      v-if="!edicion.padreId"
      v-model="edicion.padreExterno"
      class="sm:col-span-2"
      etiqueta="Padre (de fuera del hato)"
      :ayuda="ayudaDelPadreExterno(edicion.especie)"
      :longitud-maxima="120"
      :error="errores.padreExterno"
    />
  </div>
</template>
