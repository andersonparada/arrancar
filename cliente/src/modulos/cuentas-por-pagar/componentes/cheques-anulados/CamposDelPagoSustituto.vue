<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { EdicionDeDescarte } from '../../composables/cheques-anulados/edicion-de-decision';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { opcionesDeModulosDePago } from '../../composables/cheques-anulados/edicion-de-decision';
import {
  ayudaDelDocumentoDelPago,
  AVISO_DEL_PAGO_SUSTITUTO_DISTINTO,
  TEXTO_DE_YA_PAGADA,
} from '../../textos-de-cheques-de-apertura';

/** «Ya se pagó»: con qué se pagó (un pago de Bancos, o el documento de otro módulo si fue en efectivo). */
const props = defineProps<{
  pagos: OpcionBuscable<string>[];
  cargandoPagos: boolean;
  montoDistinto: boolean;
  errores: Record<string, string>;
  hoy: string;
}>();
const edicion = defineModel<EdicionDeDescarte>({ required: true });
const medios = [
  { valor: 'cuenta_bancaria' as const, texto: 'Con un pago de Bancos' },
  { valor: 'efectivo' as const, texto: 'En efectivo (documento de otro módulo)' },
];
const modulos = opcionesDeModulosDePago(usarSesion().moduloActivo);
const sinPagos = computed(() => !props.cargandoPagos && !props.pagos.length);
</script>

<template>
  <div class="space-y-4">
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ TEXTO_DE_YA_PAGADA.texto }}</p>
    <CampoSelector v-model="edicion.medio" etiqueta="Cómo se pagó" :opciones="medios" requerido />
    <template v-if="edicion.medio === 'cuenta_bancaria'">
      <CampoSelector
        v-model="edicion.movimientoDePagoId"
        etiqueta="Pago hecho en Bancos"
        :opciones="pagos"
        requerido
        :texto-vacio="cargandoPagos ? 'Buscando pagos…' : 'Elija el pago'"
        :error="errores.movimientoDePagoId"
      />
      <p v-if="sinPagos" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        No hay pagos de Bancos disponibles: solo se ofrecen cheques y notas de débito posteriores al corte que ningún
        otro módulo haya registrado. Si el pago lo registró otro módulo, elija «En efectivo».
      </p>
      <p v-if="montoDistinto" class="rounded-lg bg-trigo-300/30 p-3 text-sm" role="status">
        {{ AVISO_DEL_PAGO_SUSTITUTO_DISTINTO }}
      </p>
    </template>
    <template v-else>
      <CampoSelector
        v-model="edicion.moduloDelPago"
        etiqueta="Módulo que registró el pago"
        :opciones="modulos"
        requerido
        texto-vacio="Elija el módulo"
        :error="errores.moduloDelPago"
      />
      <CampoTexto
        v-model="edicion.documentoDelPagoId"
        etiqueta="Código del documento que pagó"
        requerido
        sin-correccion
        :longitud-maxima="36"
        :ayuda="ayudaDelDocumentoDelPago(edicion.moduloDelPago)"
        :error="errores.documentoDelPagoId"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del pago"
        tipo="date"
        requerido
        :maximo="hoy"
        :error="errores.fecha"
      />
    </template>
  </div>
</template>
