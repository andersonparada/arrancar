<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeLabor } from '../../composables/labores/edicion-de-labor';
import { NOMBRES_DE_ACTIVIDAD } from '../../composables/labores/opciones-de-labor';
import type { PreguntaDeLaLabor } from '../../composables/labores/pregunta-de-trabajo';
import type { DestinoDeLabor } from '../../servicios/labores.tipos';
import PreguntaDeTrabajo from './PreguntaDeTrabajo.vue';

defineProps<{
  destinos: { valor: DestinoDeLabor | null; texto: string }[];
  fuera: { valor: DestinoDeLabor; texto: string }[];
  pregunta: PreguntaDeLaLabor;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeLabor>({ required: true });
const actividades = opcionesDeLista(NOMBRES_DE_ACTIVIDAD, true).map((opcion) =>
  opcion.valor === null ? { ...opcion, texto: 'La de la persona' } : opcion,
);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre"
      placeholder="Corte, Limpieza…"
      requerido
      :longitud-maxima="60"
      :error="errores.nombre"
    />
    <PreguntaDeTrabajo
      v-if="pregunta.preguntar"
      v-model="edicion"
      :pregunta="pregunta"
      :fuera="fuera"
      :errores="errores"
    />
    <CampoSelector
      v-else
      v-model="edicion.destinoDelCosto"
      etiqueta="Destino"
      :opciones="destinos"
      ayuda="El trabajo en la casa del dueño no es gasto de la empresa: consulte a su contador"
      :error="errores.destinoDelCosto"
    />
    <CampoSelector
      v-model="edicion.actividad"
      etiqueta="Actividad (para el salario mínimo)"
      :opciones="actividades"
      :error="errores.actividad"
    />
    <CampoInterruptor
      v-model="edicion.peligrosa"
      etiqueta="Es peligrosa"
      descripcion="Sus horas extra quedan por revisar."
    />
    <CampoInterruptor
      v-model="edicion.construccionOMejora"
      etiqueta="Es construcción o mejora"
      descripcion="Solo avisa: puede ser parte de una obra."
    />
  </div>
</template>
