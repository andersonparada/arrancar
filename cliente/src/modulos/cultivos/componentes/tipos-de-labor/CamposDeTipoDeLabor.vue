<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeTipoDeLabor } from '../../composables/tipos-de-labor/edicion-de-tipo-de-labor';

/** Los campos del tipo de labor; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string>; referencias: Record<'rubroId', OpcionDeRegistro[]> }>();
const edicion = defineModel<EdicionDeTipoDeLabor>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.rubroId"
      etiqueta="Rubro"
      :opciones="referencias.rubroId"
      requerido
      :error="errores.rubroId"
    />
    <CampoTexto
      v-model="edicion.unidadSugerida"
      etiqueta="Unidad de pago sugerida"
      ayuda="Solo si se paga a destajo: caja, sarta, quintal. No lleva precio; puede dejarla vacía."
      :longitud-maxima="30"
      :error="errores.unidadSugerida"
    />
    <CampoInterruptor v-model="edicion.aplicaInsumos" etiqueta="Aplica insumos" />
    <CampoInterruptor v-model="edicion.esCosecha" etiqueta="Es cosecha" />
    <CampoInterruptor v-model="edicion.esTransformacion" etiqueta="Es transformación (curado, secado, ensilado)" />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
