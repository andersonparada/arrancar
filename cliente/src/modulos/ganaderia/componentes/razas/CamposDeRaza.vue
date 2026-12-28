<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { conRasgo, opcionesDeEspecie } from '../../composables/especies';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import type { EdicionDeRaza } from '../../composables/razas/edicion-de-raza';

/** Los campos de la raza; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeRaza>({ required: true });
const habilitadas = usarEspeciesHabilitadas();
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.especie"
      etiqueta="Especie"
      :opciones="opcionesDeLista(opcionesDeEspecie(conRasgo(habilitadas, 'porAnimal'), edicion.especie), false)"
      requerido
      :error="errores.especie"
    />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
