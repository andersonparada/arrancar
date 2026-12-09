<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  conModoDeFecha,
  ponerComprobante,
  ponerSegundoRenglon,
} from '../../composables/formatos-de-cheque/campos-del-formato';
import type { EdicionDeFormatoDeCheque } from '../../composables/formatos-de-cheque/edicion-de-formato-de-cheque';
import { formatoEditable } from '../../composables/formatos-de-cheque/formato-editable';
import type { ClaveDePlantilla, FormatoDeCheque, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import CampoDeMedida from './CampoDeMedida.vue';
import EditorDeFormatoDeCheque from './EditorDeFormatoDeCheque.vue';

/**
 * Todo lo que se arma de un formato: nombre, plantilla de fábrica de la que parte, papel, calibración de la impresora,
 * modo de la fecha y el lugar de cada campo. El esquema de arriba se mueve con lo que se escribe.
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
const MODOS = [
  { valor: 'texto' as const, texto: 'En texto (por ejemplo, «Guatemala, 18 de noviembre de 2026»)' },
  { valor: 'casillas' as const, texto: 'En casillas (día, mes y año por separado)' },
];

function cambiarModo(modo: FormatoDeCheque['fecha']['modo'] | undefined): void {
  if (formato.value && modo) edicion.value.formato = conModoDeFecha(formato.value, modo);
}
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
    <template v-else>
      <ul
        v-if="problemas.length"
        class="list-disc space-y-1 rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        <li v-for="problema in problemas" :key="problema">{{ problema }}</li>
      </ul>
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
      <EditorDeFormatoDeCheque
        :key="edicion.base"
        v-model="formato"
        capa="cuenta"
        :de-abajo="formatoDeLaBase"
        :solo-lectura="edicion.bloqueada"
      />

      <fieldset
        class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 disabled:opacity-70 dark:ring-tierra-700"
        :disabled="edicion.bloqueada"
      >
        <legend class="px-1 text-sm font-semibold">Papel y calibración</legend>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <CampoDeMedida v-model="formato.papel.anchoMm" etiqueta="Ancho del papel (mm)" />
          <CampoDeMedida v-model="formato.papel.altoMm" etiqueta="Alto del papel (mm)" />
          <CampoDeMedida v-model="formato.letra.tamanoPt" etiqueta="Letra (pt)" ayuda="Solo monoespaciada." />
          <span class="hidden sm:block" />
          <CampoDeMedida
            v-model="formato.desplazamiento.xMm"
            etiqueta="Mover a la derecha (mm)"
            ayuda="Negativo: a la izquierda."
          />
          <CampoDeMedida
            v-model="formato.desplazamiento.yMm"
            etiqueta="Mover hacia abajo (mm)"
            ayuda="Negativo: hacia arriba."
          />
        </div>
      </fieldset>

      <CampoSelector
        :model-value="formato.fecha.modo"
        etiqueta="Cómo se escribe la fecha"
        :opciones="MODOS"
        :deshabilitado="edicion.bloqueada"
        @update:model-value="cambiarModo"
      />

      <CampoInterruptor
        :model-value="formato.montoEnLetras.segundaLinea !== null"
        :deshabilitado="edicion.bloqueada"
        etiqueta="Usar un segundo renglón para el monto en letras"
        descripcion="Si el monto en letras no cabe en el primero, sigue en el segundo; lo que sobra se llena de asteriscos. Su lugar se mueve arriba, en el papel."
        @update:model-value="ponerSegundoRenglon(formato, $event)"
      />

      <fieldset
        class="rounded-xl p-3 ring-1 ring-tierra-200 disabled:opacity-70 dark:ring-tierra-700"
        :disabled="edicion.bloqueada"
      >
        <legend class="px-1 text-sm font-semibold">Comprobante de egreso</legend>
        <CampoInterruptor
          :model-value="formato.comprobante !== null"
          etiqueta="Va en la misma hoja, debajo del cheque"
          descripcion="Apagado, el comprobante sale en una hoja carta aparte."
          @update:model-value="ponerComprobante(formato, $event)"
        />
        <div v-if="formato.comprobante" class="mt-2 grid grid-cols-2 gap-3">
          <CampoDeMedida v-model="formato.comprobante.yMm" etiqueta="Desde arriba (mm)" />
          <CampoDeMedida v-model="formato.comprobante.altoMm" etiqueta="Alto (mm)" />
        </div>
      </fieldset>
    </template>
  </div>
</template>
