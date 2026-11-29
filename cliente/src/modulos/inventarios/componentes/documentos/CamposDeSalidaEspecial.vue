<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { ETIQUETAS_DE_CAUSA_DE_SALIDA_ESPECIAL, opcionesDeEtiquetas } from '../../composables/compartido/etiquetas';
import type { EdicionDeSalidaEspecial } from '../../composables/documentos/edicion-de-salida-especial';
import CamposDeFel from './CamposDeFel.vue';

/** El encabezado de una salida especial: por qué sale, su soporte y, si ya la tiene, la factura FEL. */
defineProps<{ errores: Record<string, string>; opcionesDeBodegas: OpcionDeRegistro[]; aviso: string | null }>();
const edicion = defineModel<EdicionDeSalidaEspecial>({ required: true });
const opcionesDeCausa = [
  { valor: null, texto: 'Elija la causa' },
  ...opcionesDeEtiquetas(ETIQUETAS_DE_CAUSA_DE_SALIDA_ESPECIAL),
];
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
      <CampoSelector
        v-model="edicion.bodegaId"
        etiqueta="Bodega de la que sale"
        :opciones="opcionesDeBodegas"
        requerido
        :error="errores.bodegaId"
      />
      <CampoSelector
        v-model="edicion.causa"
        etiqueta="Causa"
        :opciones="opcionesDeCausa"
        requerido
        :error="errores.causa"
      />
      <CampoTexto
        v-model="edicion.soporte"
        etiqueta="Soporte"
        requerido
        ayuda="Acta, carta de donación, recibo u otro documento que respalde la salida."
        :longitud-maxima="150"
        :error="errores.soporte"
      />
      <CampoTexto
        v-model="edicion.entregadoA"
        etiqueta="Entregado a"
        :longitud-maxima="150"
        :error="errores.entregadoA"
      />
      <div class="sm:col-span-2">
        <CampoTexto
          v-model="edicion.observaciones"
          etiqueta="Observaciones"
          multilinea
          :longitud-maxima="500"
          :error="errores.observaciones"
        />
      </div>
    </div>
    <p v-if="aviso" role="status" class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
      {{ aviso }}
    </p>
    <fieldset class="space-y-2">
      <legend class="text-sm font-medium">Factura FEL (si ya la emitió)</legend>
      <CamposDeFel
        v-model:serie-fel="edicion.serieFel"
        v-model:numero-fel="edicion.numeroFel"
        v-model:autorizacion-fel="edicion.autorizacionFel"
        :errores="errores"
      />
    </fieldset>
  </div>
</template>
