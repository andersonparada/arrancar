<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  AYUDA_DE_REFERENCIA,
  opcionesDeDocumentos,
  type EdicionDeLiga,
} from '../../composables/salidas/edicion-de-liga';
import type { ModuloDeDocumentoDeVenta } from '../../servicios/ventas.api';

/** Ligar el documento de una venta de ganado: se elige dónde está y el documento de la lista, o se escribe. */
defineProps<{
  modulos: { valor: ModuloDeDocumentoDeVenta; texto: string }[];
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeLiga>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Ligar el documento de la ${edicion.ventaTitulo.toLowerCase()}`"
    @cerrar="emit('cerrar')"
  >
    <p v-if="!modulos.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Para ligar el documento hace falta tener activo Libro de ventas o Ventas y cobros en esta empresa.
    </p>
    <form v-else id="form-liga-de-venta" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        La ley pide el documento al entregar el ganado. Ligarlo deja la venta lista y la saca de Pendientes.
      </p>
      <CampoSelector v-model="edicion.modulo" etiqueta="Dónde está el documento" :opciones="modulos" requerido />
      <CampoSelector
        v-if="edicion.documentos.length"
        v-model="edicion.elegido"
        etiqueta="Elegir el documento"
        :opciones="opcionesDeDocumentos(edicion.documentos)"
        texto-vacio="Escribirlo a mano"
        ayuda="Los de este comprador y los recientes, sin anular y sin ligar a otra venta."
      />
      <CampoTexto
        v-if="!edicion.elegido"
        v-model="edicion.referencia"
        :etiqueta="edicion.modulo === 'libro-de-ventas' ? 'Autorización FEL' : 'Número de la venta'"
        requerido
        sin-correccion
        :longitud-maxima="60"
        :ayuda="AYUDA_DE_REFERENCIA[edicion.modulo]"
        :error="errores.referencia"
      />
      <CampoTexto
        v-if="edicion.modulo === 'cuentas-por-cobrar' && !edicion.elegido"
        v-model="edicion.fecha"
        etiqueta="Fecha de esa venta"
        requerido
        tipo="date"
        ayuda="Con el número y la fecha se encuentra la venta."
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="modulos.length" tipo="submit" form="form-liga-de-venta" :cargando="enviando">
        Ligar el documento
      </BotonBase>
    </template>
  </VentanaModal>
</template>
