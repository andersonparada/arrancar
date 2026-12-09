<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAnimal } from '../../composables/animales/edicion-de-animal';
import type { CatalogosParaAnimal } from '../../composables/animales/tipos-del-formulario';
import CamposDeIdentidadDelAnimal from './CamposDeIdentidadDelAnimal.vue';
import CamposDePropiedadDelAnimal from './CamposDePropiedadDelAnimal.vue';
import CamposDeUbicacionDelAnimal from './CamposDeUbicacionDelAnimal.vue';

/** Todos los campos del animal, en tarjetas por tema; al corregir solo salen los que se pueden corregir. */
defineProps<{ errores: Record<string, string>; catalogos: CatalogosParaAnimal; esNuevo: boolean }>();
const edicion = defineModel<EdicionDeAnimal>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase>
      <h2 class="mb-4 font-semibold">Qué animal es</h2>
      <CamposDeIdentidadDelAnimal v-model="edicion" :errores="errores" :razas="catalogos.razas" :es-nuevo="esNuevo" />
    </TarjetaBase>
    <TarjetaBase>
      <h2 class="mb-4 font-semibold">{{ esNuevo ? 'Dónde está y para qué sirve' : 'Alta' }}</h2>
      <CamposDeUbicacionDelAnimal
        v-model="edicion"
        :errores="errores"
        :fincas="catalogos.fincas"
        :potreros="catalogos.potreros"
        :es-nuevo="esNuevo"
      />
    </TarjetaBase>
    <TarjetaBase v-if="esNuevo">
      <h2 class="mb-4 font-semibold">De quién es y su fierro</h2>
      <CamposDePropiedadDelAnimal
        v-model="edicion"
        :errores="errores"
        :terceros="catalogos.terceros"
        :fierros="catalogos.fierros"
      />
    </TarjetaBase>
    <TarjetaBase>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        contar
        :error="errores.observaciones"
      />
    </TarjetaBase>
  </div>
</template>
