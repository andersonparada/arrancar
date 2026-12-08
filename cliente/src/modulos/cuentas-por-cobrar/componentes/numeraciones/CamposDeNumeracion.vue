<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  llevaForma,
  OPCIONES_DE_DOCUMENTO,
  type EdicionDeNumeracion,
} from '../../composables/numeraciones/edicion-de-numeracion';

/** Los campos de la numeración. `hayCajas` es falso cuando no se pudieron leer las cajas: entonces se explica. */
defineProps<{
  errores: Record<string, string>;
  opcionesDeForma: OpcionBuscable<string | null>[];
  opcionesDeCaja: OpcionBuscable<string | null>[];
  hayCajas: boolean;
}>();
const edicion = defineModel<EdicionDeNumeracion>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-if="!edicion.id"
      v-model="edicion.documento"
      etiqueta="Qué numera"
      :opciones="opcionesDeLista(OPCIONES_DE_DOCUMENTO, false)"
      requerido
      :error="errores.documento"
    />
    <p v-else class="text-sm">
      <span class="text-tierra-500">Numera:</span> {{ OPCIONES_DE_DOCUMENTO[edicion.documento] }}
    </p>
    <CampoSelector
      v-if="!edicion.id && llevaForma(edicion.documento)"
      v-model="edicion.formaId"
      etiqueta="Forma de venta"
      :opciones="opcionesDeForma"
      requerido
      :error="errores.formaId"
    />
    <p v-if="!hayCajas" class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
      Todavía no se pueden leer las cajas (aún no existen o no tiene permiso para verlas): la numeración será general.
    </p>
    <CampoSelector v-else v-model="edicion.cajaId" etiqueta="Caja" :opciones="opcionesDeCaja" :error="errores.cajaId" />
    <CampoTexto
      v-model="edicion.prefijo"
      etiqueta="Prefijo"
      requerido
      sin-correccion
      :longitud-maxima="20"
      ayuda="De 2 a 6 letras o dígitos, sin espacios ni guiones (por ejemplo CV)."
      :error="errores.prefijo"
    />
    <p v-if="edicion.vistaPrevia" class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
      Así se imprimirá el próximo: <strong class="tabular-nums">No. {{ edicion.vistaPrevia }}</strong>
    </p>
    <p v-if="edicion.id" class="text-xs text-tierra-600 dark:text-tierra-300">
      Si ya se emitieron documentos con esta numeración, solo se puede cambiar el nombre y si está activa. Para cambiar
      de prefijo use «Reemplazar»: lo ya impreso no se toca.
    </p>
    <CampoInterruptor
      v-if="edicion.id"
      v-model="edicion.activa"
      etiqueta="Activa"
      descripcion="Una numeración inactiva ya no numera documentos nuevos."
    />
  </div>
</template>
