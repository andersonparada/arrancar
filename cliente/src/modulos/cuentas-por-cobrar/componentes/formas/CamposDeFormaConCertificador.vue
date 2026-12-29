<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  opcionesDeConexion,
  TIPOS_DE_FACTURA,
  type EdicionDeFormaConCertificador,
} from '../../composables/formas/edicion-de-forma-con-certificador';
import type { ReferenciasDeForma } from '../../composables/formas/detalles-de-forma-con-certificador';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';
import AlcanceDeLaForma from './AlcanceDeLaForma.vue';

const props = defineProps<{
  errores: Record<string, string>;
  referencias: ReferenciasDeForma;
  cajas: ItemMarcable[] | null;
  usuarios: ItemMarcable[] | null;
}>();
const edicion = defineModel<EdicionDeFormaConCertificador>({ required: true });
const conexiones = computed(() => opcionesDeConexion(props.referencias.conexiones, edicion.value.conexionId));
const localidades = computed(() =>
  [...props.referencias.localidades]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((una) => ({ valor: una.id, texto: una.nombre })),
);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :longitud-maxima="80" :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.tipoDte"
      etiqueta="Documento que emite"
      :opciones="TIPOS_DE_FACTURA"
      :deshabilitado="!!edicion.id"
      requerido
      :error="errores.tipoDte"
    />
    <p v-if="edicion.id" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      El tipo de documento no se cambia: para otro tipo, cree otra forma.
    </p>
    <CampoSelector
      v-model="edicion.conexionId"
      etiqueta="Conexión con el certificador"
      :opciones="conexiones"
      requerido
      :error="errores.conexionId"
    />
    <p v-if="!conexiones.length" role="status" class="-mt-2 text-sm text-amber-800 dark:text-amber-200">
      No hay una conexión activa que pueda elegir: actívela en «Mi certificador» (o pida el permiso para verla).
    </p>
    <CampoSelector
      v-model="edicion.localidadId"
      etiqueta="Establecimiento"
      :opciones="localidades"
      requerido
      :error="errores.localidadId"
    />
    <CampoInterruptor
      v-model="edicion.admiteCredito"
      etiqueta="Admite crédito"
      descripcion="Márquela si con esta forma se puede vender fiado."
    />
    <AlcanceDeLaForma v-model="edicion" :cajas="cajas" :usuarios="usuarios" />
    <CampoInterruptor
      v-model="edicion.activa"
      etiqueta="Activa"
      descripcion="Una forma inactiva ya no se ofrece al vender; lo vendido con ella se conserva."
    />
  </div>
</template>
