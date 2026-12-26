<script setup lang="ts">
import { useId } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { EdicionDeLabor } from '../../composables/labores/edicion-de-labor';
import type { PreguntaDeLaLabor } from '../../composables/labores/pregunta-de-trabajo';
import { TEXTOS_DE_ENLACE } from '../../composables/labores/traer-de-cultivos';
import type { DestinoDeLabor } from '../../servicios/labores.tipos';

defineProps<{
  pregunta: PreguntaDeLaLabor;
  fuera: { valor: DestinoDeLabor; texto: string }[];
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeLabor>({ required: true });
const nombre = useId();
const veLosTipos = usarSesion().puede('cultivos.tipos-de-labor.ver');
const RESPUESTAS = [
  { valor: 'siembra', texto: 'En una siembra', ayuda: 'Chapeo, corte, riego…' },
  { valor: 'finca', texto: 'Para toda la finca', ayuda: 'Cercos, caminos, bodega: se reparte entre las siembras' },
  { valor: 'no_es_del_campo', texto: 'No es del campo', ayuda: '' },
] as const;
</script>

<template>
  <p v-if="pregunta.enlazadaCon !== null" class="text-sm">{{ TEXTOS_DE_ENLACE.enlazada(pregunta.enlazadaCon) }}</p>
  <div v-else class="space-y-3">
    <fieldset class="space-y-2">
      <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">¿En qué se trabaja?</legend>
      <label v-for="respuesta in RESPUESTAS" :key="respuesta.valor" class="flex min-h-11 items-start gap-2">
        <input v-model="edicion.enQue" type="radio" :name="nombre" :value="respuesta.valor" class="mt-1" />
        <span>
          {{ respuesta.texto }}
          <span v-if="respuesta.ayuda" class="block text-sm text-tierra-500">{{ respuesta.ayuda }}</span>
        </span>
      </label>
      <p v-if="errores.enQue" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.enQue }}</p>
    </fieldset>
    <template v-if="edicion.enQue === 'siembra'">
      <CampoSelector
        v-if="pregunta.libres.length"
        v-model="edicion.tipoDeLaborId"
        :etiqueta="TEXTOS_DE_ENLACE.cual"
        :opciones="[{ valor: null, texto: 'Elija…' }, ...pregunta.libres]"
        :error="errores.tipoDeLaborId"
      />
      <div v-else class="space-y-1 text-sm text-amber-800 dark:text-amber-200">
        <p>{{ TEXTOS_DE_ENLACE.ningunaLibre }}</p>
        <RouterLink v-if="veLosTipos" :to="{ name: 'cultivos.tipos-de-labor' }" class="font-medium underline">
          {{ TEXTOS_DE_ENLACE.irALosTipos }}
        </RouterLink>
        <p v-else>{{ TEXTOS_DE_ENLACE.sinAccesoALosTipos }}</p>
      </div>
    </template>
    <CampoSelector
      v-if="edicion.enQue === 'no_es_del_campo'"
      v-model="edicion.destinoDelCosto"
      etiqueta="Destino"
      :opciones="[{ valor: null, texto: 'Elija…' }, ...fuera]"
      ayuda="El trabajo en la casa del dueño no es gasto de la empresa: consulte a su contador"
      :error="errores.destinoDelCosto"
    />
  </div>
</template>
