<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeFormatoDeCheque } from '../../composables/formatos-de-cheque/edicion-de-formato-de-cheque';
import { formatoEditable } from '../../composables/formatos-de-cheque/formato-editable';
import type { ClaveDePlantilla, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import CamposDeMedidasDelFormato from './CamposDeMedidasDelFormato.vue';

/**
 * Todo lo que se arma de un formato: nombre, plantilla de fábrica de la que parte y sus medidas (papel, calibración de
 * la impresora, modo de la fecha y el lugar de cada campo). El esquema de arriba se mueve con lo que se escribe.
 */
const props = defineProps<{
  errores: Record<string, string>;
  problemas: string[];
  plantillas: PlantillaDeCheque[];
}>();
const emit = defineEmits<{ 'cambiar-base': [base: ClaveDePlantilla]; adoptar: [] }>();
const edicion = defineModel<EdicionDeFormatoDeCheque>({ required: true });

const formato = formatoEditable(edicion);
const opcionesDeBase = computed(() => props.plantillas.map((p) => ({ valor: p.clave, texto: p.nombre })));
const descripcionDeBase = computed(() => props.plantillas.find((p) => p.clave === edicion.value.base)?.descripcion);
/** El formato de la plantilla de la que parte: lo que se ve punteado y a lo que vuelve «Usar el de la base». */
const formatoDeLaBase = computed(() => props.plantillas.find((p) => p.clave === edicion.value.base)?.formato ?? null);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre del formato"
      requerido
      :longitud-maxima="80"
      :error="errores.nombre"
    />
    <CampoSelector
      :model-value="edicion.base"
      etiqueta="Plantilla de fábrica de la que parte"
      :opciones="opcionesDeBase"
      :deshabilitado="edicion.bloqueada"
      @update:model-value="$event && emit('cambiar-base', $event)"
    />
    <p v-if="descripcionDeBase" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">{{ descripcionDeBase }}</p>
    <p class="rounded-lg bg-trigo-300/30 p-3 text-xs text-tierra-800 dark:bg-trigo-500/10 dark:text-trigo-300">
      Cambiar la plantilla reemplaza todas las medidas por las de la nueva. Las medidas son aproximadas: imprima la
      prueba de alineación en una hoja en blanco y póngala sobre un cheque contra la luz antes de gastar uno real.
    </p>

    <p v-if="!formato" class="text-sm text-tierra-500" role="status">Cargando las plantillas…</p>
    <CamposDeMedidasDelFormato
      v-else
      :key="edicion.base"
      v-model="formato"
      :problemas="problemas"
      capa="cuenta"
      :de-abajo="formatoDeLaBase"
      :solo-lectura="edicion.bloqueada"
    >
      <template #aviso>
        <div
          v-if="edicion.versionNueva"
          class="space-y-2 rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-800 dark:bg-trigo-500/10 dark:text-trigo-300"
          role="status"
        >
          <p>
            La plantilla tiene una versión nueva (la {{ edicion.versionNueva.version }}). Este formato sigue en la
            anterior y por ahora solo se puede ver: adopte la nueva para moverlo.
          </p>
          <p v-if="edicion.versionNueva.motivo">Lo que dice soporte: {{ edicion.versionNueva.motivo }}</p>
          <BotonBase
            v-permiso="'bancos.formatos-de-cheque.editar'"
            variante="secundario"
            pequeno
            @click="emit('adoptar')"
          >
            Ver y adoptar
          </BotonBase>
        </div>
      </template>
    </CamposDeMedidasDelFormato>
  </div>
</template>
