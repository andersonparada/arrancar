<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { EdicionDeDeterioro } from '../../composables/deterioros/edicion-de-deterioro';

/** Registro de la estimación de deterioro (o su reversión) de un artículo al cierre de un mes. */
defineProps<{
  opcionesDeArticulos: OpcionDeRegistro[];
  existenciaActual: string | null;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDeterioro>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Registrar deterioro" @cerrar="emit('cerrar')">
    <form id="form-de-deterioro" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">
        Compare lo que costó el artículo con lo que se podría obtener hoy al venderlo, descontando los gastos de venta
        (valor neto realizable). El sistema calcula el monto: si falta estimar, registra un deterioro; si ya sobra, una
        reversión. Es una estimación contable: no cambia el costo del inventario ni se deduce de impuestos.
      </p>
      <CampoSelector
        v-model="edicion.articuloId"
        etiqueta="Artículo"
        requerido
        :opciones="opcionesDeArticulos"
        :error="errores.articuloId"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del cierre"
        tipo="date"
        requerido
        ayuda="El último día del mes que está cerrando."
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.cantidadEvaluada"
        etiqueta="Cantidad evaluada"
        requerido
        tipo="number"
        paso="any"
        :ayuda="
          existenciaActual === null
            ? 'Toda la existencia del artículo en la empresa a esa fecha, en su unidad base.'
            : `Toda la existencia a esa fecha. A esa fecha hay ${formatearCantidadDeInventario(existenciaActual)} (incluye lo que viaja entre bodegas); corríjala si no es la que contó.`
        "
        :error="errores.cantidadEvaluada"
      />
      <CampoTexto
        v-model="edicion.valorNetoRealizableUnitario"
        etiqueta="Valor neto realizable por unidad"
        requerido
        tipo="number"
        paso="any"
        ayuda="Precio estimado de venta menos los gastos para venderlo, por unidad base."
        :error="errores.valorNetoRealizableUnitario"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="500"
        contar
        ayuda="Por qué vale menos (daño, obsolescencia, baja de precio…); sustenta el cálculo."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-deterioro" :cargando="enviando">Registrar</BotonBase>
    </template>
  </VentanaModal>
</template>
