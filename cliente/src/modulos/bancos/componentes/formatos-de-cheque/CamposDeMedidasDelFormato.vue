<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  conModoDeFecha,
  entradasDelFormato,
  leerCampo,
  ponerCampo,
  ponerComprobante,
  ponerSegundoRenglon,
} from '../../composables/formatos-de-cheque/campos-del-formato';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import CampoDeMedida from './CampoDeMedida.vue';
import EditorDeCampo from './EditorDeCampo.vue';
import EsquemaDelFormato from './EsquemaDelFormato.vue';

/**
 * Las medidas de un formato: esquema a escala, papel y calibración, modo de la fecha, lugar de cada campo y comprobante.
 * Lo usan el formato de la cuenta y la publicación de una base de soporte.
 */
defineProps<{ problemas: string[] }>();
const formato = defineModel<FormatoDeCheque>({ required: true });

const entradas = computed(() => entradasDelFormato(formato.value));
const MODOS = [
  { valor: 'texto' as const, texto: 'En texto (por ejemplo, «Guatemala, 18 de noviembre de 2026»)' },
  { valor: 'casillas' as const, texto: 'En casillas (día, mes y año por separado)' },
];
const GRUPOS = [
  { grupo: 'fecha', titulo: 'Fecha' },
  { grupo: 'cheque', titulo: 'Beneficiario y montos' },
  { grupo: 'leyendas', titulo: 'Leyendas' },
  { grupo: 'talon', titulo: 'Talón (lo que conserva la empresa)' },
] as const;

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
    <EsquemaDelFormato :formato="formato" />

    <fieldset class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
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
      @update:model-value="cambiarModo"
    />

    <template v-for="grupo in GRUPOS" :key="grupo.grupo">
      <h3 class="pt-2 text-sm font-semibold text-tierra-700 dark:text-tierra-200">{{ grupo.titulo }}</h3>
      <EditorDeCampo
        v-for="entrada in entradas.filter((e) => e.grupo === grupo.grupo)"
        :key="entrada.clave"
        :entrada="entrada"
        :model-value="leerCampo(formato, entrada.clave)"
        @usar="ponerCampo(formato, entrada.clave, $event)"
      />
      <fieldset v-if="grupo.grupo === 'cheque'" class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
        <legend class="px-1 text-sm font-semibold">Monto en letras (segundo renglón)</legend>
        <CampoInterruptor
          :model-value="formato.montoEnLetras.segundaLinea !== null"
          etiqueta="Usar un segundo renglón"
          descripcion="Si el monto en letras no cabe en el primero, sigue en el segundo; lo que sobra se llena de asteriscos."
          @update:model-value="ponerSegundoRenglon(formato, $event)"
        />
        <div v-if="formato.montoEnLetras.segundaLinea" class="mt-2 grid grid-cols-3 gap-3">
          <CampoDeMedida v-model="formato.montoEnLetras.segundaLinea.xMm" etiqueta="Izquierda (mm)" />
          <CampoDeMedida v-model="formato.montoEnLetras.segundaLinea.yMm" etiqueta="Arriba (mm)" />
          <CampoDeMedida v-model="formato.montoEnLetras.segundaLinea.anchoMm" etiqueta="Ancho (mm)" />
        </div>
      </fieldset>
    </template>

    <fieldset class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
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
