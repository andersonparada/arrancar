<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeCaja } from '../../composables/cajas/edicion-de-caja';

/** Los campos de la caja; el formulario en página los usa. */
defineProps<{
  errores: Record<string, string>;
  opciones: { localidadId: OpcionDeRegistro[]; bodegaId: OpcionDeRegistro[] };
  puedeElegirLocalidad: boolean;
  puedeElegirBodega: boolean;
}>();
const edicion = defineModel<EdicionDeCaja>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre"
      requerido
      :solo-lectura="edicion.directa"
      :ayuda="
        edicion.directa
          ? 'La caja de venta directa no cambia de nombre ni se inactiva.'
          : 'Como la conocen los cajeros, por ejemplo «Caja del mostrador».'
      "
      :error="errores.nombre"
    />
    <CampoSelector
      v-if="puedeElegirLocalidad"
      v-model="edicion.localidadId"
      etiqueta="Localidad"
      :opciones="opciones.localidadId"
      :error="errores.localidadId"
    />
    <CampoSelector
      v-if="puedeElegirBodega"
      v-model="edicion.bodegaId"
      etiqueta="Bodega"
      :opciones="opciones.bodegaId"
      :error="errores.bodegaId"
    />
    <p v-if="puedeElegirBodega" class="-mt-2 text-xs text-tierra-500">
      Solo hace falta si esta caja vende lo que descuenta existencias.
    </p>
    <CampoInterruptor
      v-if="!edicion.directa"
      v-model="edicion.activa"
      etiqueta="Activa"
      descripcion="Una caja inactiva no abre turnos nuevos. Si tiene un turno abierto, ciérrelo antes."
    />
  </div>
</template>
