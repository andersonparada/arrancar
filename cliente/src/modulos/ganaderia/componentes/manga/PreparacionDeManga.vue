<script setup lang="ts">
import { Play } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeManga } from '../../composables/pesos/edicion-de-manga';
import type { DefinicionDeActividad } from '../../composables/reproduccion/actividades-de-manga';
import SelectorDeOpciones from '../reproduccion/SelectorDeOpciones.vue';

/**
 * El primer paso de la Manga: qué se hace, dónde y cuándo. Con un lote, la manga sabe cuántos animales faltan; sin lote,
 * se busca cada animal por su arete.
 */
withDefaults(
  defineProps<{
    titulo?: string;
    ayudaDelLote?: string;
    /** Las actividades que se pueden elegir; vacío cuando la pantalla ya fija la suya (sanidad). */
    actividades?: DefinicionDeActividad[];
    fincas: OpcionDeRegistro[];
    lotes: OpcionDeRegistro[];
    puedeElegirLote: boolean;
    errores: Record<string, string>;
    enviando: boolean;
    falta: string;
  }>(),
  {
    titulo: 'Preparar la manga',
    ayudaDelLote: 'Con un lote, la manga le dice cuáles animales faltan.',
    actividades: () => [],
  },
);
const emit = defineEmits<{ abrir: [] }>();
const edicion = defineModel<EdicionDeManga>({ required: true });
</script>

<template>
  <form @submit.prevent="emit('abrir')">
    <TarjetaBase class="space-y-4">
      <h2 class="font-semibold">{{ titulo }}</h2>
      <SelectorDeOpciones
        v-if="actividades.length > 1"
        v-model="edicion.actividad"
        leyenda="¿Qué van a hacer?"
        nombre="actividad-de-la-manga"
        :opciones="actividades.map(({ valor, texto }) => ({ valor, texto }))"
      />
      <p v-if="actividades.length" class="-mt-2 text-sm text-tierra-600 dark:text-tierra-300">
        {{ actividades.find((actividad) => actividad.valor === edicion.actividad)?.ayuda }}
      </p>
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Finca"
        :opciones="fincas"
        requerido
        :error="errores.localidadId"
      />
      <CampoSelector
        v-if="puedeElegirLote"
        v-model="edicion.loteId"
        etiqueta="Lote (opcional)"
        :opciones="lotes"
        :error="errores.loteId"
      />
      <p v-if="puedeElegirLote" class="-mt-2 text-xs text-tierra-500">
        {{ ayudaDelLote }}
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha de la manga"
          tipo="date"
          :maximo="hoyEnIso()"
          requerido
          :error="errores.fecha"
        />
        <CampoTexto
          v-model="edicion.responsable"
          etiqueta="Quién la hace"
          :longitud-maxima="120"
          requerido
          :error="errores.responsable"
        />
      </div>
      <div class="flex flex-wrap items-center justify-end gap-3">
        <p v-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
        <BotonBase tipo="submit" :icono="Play" :cargando="enviando" :deshabilitado="!!falta">Abrir la manga</BotonBase>
      </div>
    </TarjetaBase>
  </form>
</template>
