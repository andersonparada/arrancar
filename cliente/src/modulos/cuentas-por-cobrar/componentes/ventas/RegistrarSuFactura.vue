<script setup lang="ts">
import { computed, useId } from 'vue';
import { FileText } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import MesDelImpuestoDeLasVentas from '@/modulos/core/componentes/ventas-anotadas/MesDelImpuestoDeLasVentas.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { errorDeAutorizacion } from '../../composables/venta-con-factura/edicion-de-factura';
import { usarSuFactura } from '../../composables/ventas/usar-su-factura';
import type { Venta } from '../../servicios/ventas.api';
import ConceptosDeSuFactura from './ConceptosDeSuFactura.vue';
import ConceptosInactivos from './ConceptosInactivos.vue';
import TipoDeFactura from '../venta-con-factura/TipoDeFactura.vue';

/** «Registrar su factura»: la factura que se hizo fuera, de una venta ya anotada. Nada se vende ni se cobra otra vez. */
const props = defineProps<{ venta: Venta }>();
const emit = defineEmits<{ registrada: [] }>();
const sesion = usarSesion();
const formulario = usarSuFactura(
  () => props.venta,
  () => emit('registrada'),
);
const { abierta, factura, escogido, meses, conceptos, tipo, falta, enviando, errores } = formulario;
const { productos, inactivos, elegidos } = conceptos;
const puede = computed(
  () => sesion.moduloActivo('libro-de-ventas') && sesion.puede('cuentas-por-cobrar.regularizaciones.crear'),
);
const idDelFormulario = useId();
</script>

<template>
  <BotonBase v-if="puede" variante="secundario" :icono="FileText" @click="formulario.abrir">
    Registrar su factura
  </BotonBase>
  <VentanaModal :abierta="abierta" titulo="Registrar su factura" @cerrar="formulario.cerrar">
    <form :id="idDelFormulario" class="space-y-3" autocomplete="off" novalidate @submit.prevent="formulario.guardar">
      <p class="text-sm">
        Escriba los datos de la factura que ya hizo. La mercadería y el pago ya están anotados; no se repiten.
      </p>
      <p class="rounded-xl border border-tierra-200 p-3 text-sm wrap-break-word dark:border-tierra-700">
        Venta n.º {{ venta.numeroImpreso ?? venta.numero }} del {{ formatearFecha(venta.fecha) }} ·
        {{ venta.nombreDelCliente }} · <strong>{{ formatearMonto(venta.total) }}</strong>
      </p>
      <ConceptosInactivos :inactivos="inactivos" />
      <ConceptosDeSuFactura v-model:elegidos="elegidos" :productos="productos" :errores="errores" />
      <CampoTexto
        v-model="factura.fechaDeEmision"
        etiqueta="Fecha de emisión"
        tipo="date"
        :error="errores.fechaDeEmision"
        requerido
      />
      <TipoDeFactura :tipo="tipo" :elegido="factura.tipoDte" :error="errores.tipoDte" />
      <div class="grid grid-cols-2 gap-3">
        <CampoTexto v-model="factura.serie" etiqueta="Serie" :error="errores.serie" :longitud-maxima="20" requerido />
        <CampoTexto
          v-model="factura.numero"
          etiqueta="Número"
          :error="errores.numero"
          :longitud-maxima="20"
          requerido
        />
      </div>
      <CampoTexto
        v-model="factura.autorizacion"
        etiqueta="Número de autorización"
        ayuda="Los 36 caracteres; puede pegarlos."
        :error="errorDeAutorizacion(factura.autorizacion) ?? errores.autorizacion"
        sin-correccion
        :longitud-maxima="36"
        requerido
      />
      <MesDelImpuestoDeLasVentas
        v-model:mes="escogido.mes"
        v-model:motivo="escogido.motivo"
        :meses="meses"
        :hay-que-elegir="escogido.hayQueElegir"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Si la factura es por otro monto o cubre varias ventas, regístrela desde Venta con factura. Esto no emite la
        factura en la SAT.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="formulario.cerrar">Cancelar</BotonBase>
      <p v-if="falta" role="status" class="self-center text-xs text-tierra-500 sm:mr-auto sm:order-first">
        {{ falta }}
      </p>
      <BotonBase tipo="submit" :form="idDelFormulario" :deshabilitado="!!falta" :cargando="enviando">
        Guardar factura
      </BotonBase>
    </template>
  </VentanaModal>
</template>
