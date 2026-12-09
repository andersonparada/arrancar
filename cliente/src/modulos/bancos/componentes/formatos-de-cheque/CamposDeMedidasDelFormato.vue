<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  conModoDeFecha,
  ponerComprobante,
  ponerSegundoRenglon,
} from '../../composables/formatos-de-cheque/campos-del-formato';
import type { Capa } from '../../composables/formatos-de-cheque/capas-del-formato';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import CampoDeMedida from './CampoDeMedida.vue';
import EditorDeFormatoDeCheque from './EditorDeFormatoDeCheque.vue';

/**
 * Las medidas de un formato: editor visual (papel a escala con un marco por campo y panel de medidas), papel y
 * calibración, modo de la fecha, segundo renglón y comprobante. Lo usan el formato de la cuenta (`capa` «cuenta») y la
 * publicación de una base de soporte (`capa` «base»). `deAbajo` es el formato de la capa de abajo y `soloLectura`
 * bloquea todo (formato de una versión anterior de la plantilla).
 */
withDefaults(
  defineProps<{ problemas: string[]; capa?: Capa; deAbajo?: FormatoDeCheque | null; soloLectura?: boolean }>(),
  { capa: 'cuenta', deAbajo: null, soloLectura: false },
);
const formato = defineModel<FormatoDeCheque>({ required: true });

const MODOS = [
  { valor: 'texto' as const, texto: 'En texto (por ejemplo, «Guatemala, 18 de noviembre de 2026»)' },
  { valor: 'casillas' as const, texto: 'En casillas (día, mes y año por separado)' },
];

function cambiarModo(modo: FormatoDeCheque['fecha']['modo'] | undefined): void {
  if (modo) formato.value = conModoDeFecha(formato.value, modo);
}
</script>

<template>
  <div class="space-y-4">
    <ul
      v-if="problemas.length"
      class="list-disc space-y-1 rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <li v-for="problema in problemas" :key="problema">{{ problema }}</li>
    </ul>
    <slot name="aviso" />
    <EditorDeFormatoDeCheque v-model="formato" :capa="capa" :de-abajo="deAbajo" :solo-lectura="soloLectura" />

    <fieldset
      class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 disabled:opacity-70 dark:ring-tierra-700"
      :disabled="soloLectura"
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
      :deshabilitado="soloLectura"
      @update:model-value="cambiarModo"
    />

    <CampoInterruptor
      :model-value="formato.montoEnLetras.segundaLinea !== null"
      :deshabilitado="soloLectura"
      etiqueta="Usar un segundo renglón para el monto en letras"
      descripcion="Si el monto en letras no cabe en el primero, sigue en el segundo; lo que sobra se llena de asteriscos. Su lugar se mueve arriba, en el papel."
      @update:model-value="ponerSegundoRenglon(formato, $event)"
    />

    <fieldset
      class="rounded-xl p-3 ring-1 ring-tierra-200 disabled:opacity-70 dark:ring-tierra-700"
      :disabled="soloLectura"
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
  </div>
</template>
