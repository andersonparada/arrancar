<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_DE_USO_DE_LA_OBRA,
  TEXTO_DE_CONSUMO_INTERNO,
  TEXTO_DE_MANTENIMIENTO,
  TEXTO_DE_OBRA_O_USO_PROPIO,
  TEXTO_DE_USO_PERSONAL,
} from '../../textos';
import { esDestinoDeActivoFijo, llevaConceptoDeGasto } from '../../composables/documentos/destinos-de-salida';
import type { EdicionDeSalida } from '../../composables/documentos/edicion-de-documento';

/**
 * El encabezado de una salida por consumo. Con destino gasto (o mantenimiento de un activo) se carga al concepto
 * elegido (de ahí sale la cuenta contable); con consumo interno (Libro de compras apagado) no lleva concepto. Con
 * Activos fijos se puede elegir también obra o uso propio y mantenimiento, cada uno con su activo. Localidad y
 * departamento son el centro de costo, opcionales.
 */
defineProps<{
  errores: Record<string, string>;
  opcionesDeBodegas: OpcionDeRegistro[];
  destinos: OpcionDeRegistro[];
  activos: OpcionDeRegistro[];
  conceptos: OpcionDeRegistro[];
  localidades: OpcionDeRegistro[];
  departamentos: OpcionDeRegistro[];
  verLocalidades: boolean;
  verDepartamentos: boolean;
}>();
const edicion = defineModel<EdicionDeSalida>({ required: true });
</script>

<template>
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
      v-if="destinos.length > 1"
      v-model="edicion.destino"
      etiqueta="Destino"
      :opciones="destinos"
      requerido
      :error="errores.destino"
    />
    <CampoSelector
      v-if="esDestinoDeActivoFijo(edicion.destino)"
      v-model="edicion.activoFijoId"
      etiqueta="Activo fijo"
      :opciones="activos"
      requerido
      :error="errores.activoFijoId"
    />
    <CampoSelector
      v-if="edicion.destino === 'obra_de_activo_fijo'"
      v-model="edicion.usoDeLaObra"
      etiqueta="Qué sale a la obra"
      :opciones="[...OPCIONES_DE_USO_DE_LA_OBRA]"
      requerido
      :error="errores.usoDeLaObra"
    />
    <CampoSelector
      v-if="llevaConceptoDeGasto(edicion.destino)"
      v-model="edicion.conceptoDeGastoId"
      etiqueta="Concepto de gasto"
      :opciones="conceptos"
      requerido
      :error="errores.conceptoDeGastoId"
    />
    <p
      v-if="edicion.destino === 'consumo_interno'"
      class="self-end text-sm text-tierra-600 dark:text-tierra-300"
      data-prueba="aviso-consumo-interno"
    >
      {{ TEXTO_DE_CONSUMO_INTERNO }}
    </p>
    <p
      v-else-if="edicion.destino === 'obra_de_activo_fijo'"
      class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300"
      data-prueba="aviso-obra-o-uso-propio"
    >
      {{ TEXTO_DE_OBRA_O_USO_PROPIO }}
      <span class="mt-1 block font-medium" data-prueba="aviso-uso-personal">{{ TEXTO_DE_USO_PERSONAL }}</span>
    </p>
    <p
      v-else-if="edicion.destino === 'mantenimiento_de_activo_fijo'"
      class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300"
      data-prueba="aviso-mantenimiento"
    >
      {{ TEXTO_DE_MANTENIMIENTO }}
    </p>
    <CampoTexto v-model="edicion.entregadoA" etiqueta="Entregado a" :error="errores.entregadoA" />
    <CampoSelector
      v-if="verLocalidades"
      v-model="edicion.localidadId"
      etiqueta="Localidad (centro de costo)"
      :opciones="localidades"
      :error="errores.localidadId"
    />
    <CampoSelector
      v-if="verDepartamentos"
      v-model="edicion.departamentoId"
      etiqueta="Departamento (centro de costo)"
      :opciones="departamentos"
      :error="errores.departamentoId"
    />
    <div class="sm:col-span-2">
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
    </div>
  </div>
</template>
