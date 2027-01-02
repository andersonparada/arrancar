<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import { opcionesDeForma } from '../../composables/pagos/opciones-del-pago';
import type { DatosDeLaFactura } from '../../composables/pagos/datos-de-la-factura';
import { fechaEnTexto } from '../../composables/documentos/edicion-de-documento';
import { usarModulosDelPago, type OpcionesDelPago } from '../../composables/pagos/usar-opciones-de-pago';
import { TEXTOS_DEL_PAGO as textos } from '../../textos-de-compras-pagadas';
import { opcionesDeOrigen, preguntaDeDondeSalio } from '../../composables/pagos/dinero-guardado-del-pago';
import CamposDeLaForma from './CamposDeLaForma.vue';
import OpcionesDeRadio from './OpcionesDeRadio.vue';
import PreguntaDeRetencion from './PreguntaDeRetencion.vue';

/** «¿Con qué se pagó?», qué día y lo que cada respuesta pide. Sirve para pagar y para «Ya me lo devolvió». */
const props = defineProps<{
  opciones: OpcionesDelPago;
  errores: Record<string, string>;
  devolucion?: boolean;
  /** Para los avisos y la pregunta de la retención; sin ella (varias a la vez) no se preguntan. */
  factura?: DatosDeLaFactura;
  /** Al aclarar: no cambia el día y admite «Mi contador ya hizo la partida». */
  aclarar?: boolean;
  /** Varias facturas a la vez: el día vacío es el de cada una y el movimiento del banco se escoge por fila. */
  enTanda?: boolean;
}>();
const edicion = defineModel<EdicionDePago>({ required: true });
const modulos = usarModulosDelPago();
const hoy = fechaEnTexto(new Date());

const formas = computed(() => {
  const { devolucion, aclarar, enTanda, opciones } = props;
  const { tipoDePersona, dineroGuardado: guardado } = opciones;
  const todas = opcionesDeForma({ ...modulos, tipoDePersona, devolucion, aclarar, guardado });
  return enTanda && modulos.conBancos ? todas.filter(({ valor }) => valor !== 'banco') : todas;
});
const conRetencion = computed(() => !props.devolucion && !props.aclarar && !!props.factura?.retenciones.length);
const otraMoneda = computed(() => {
  const factura = props.factura;
  return !!factura && factura.moneda !== 'GTQ' && !!edicion.value.fecha && edicion.value.fecha !== factura.fechaEmision;
});
const origenes = computed(() => {
  const guardado = props.opciones.dineroGuardado;
  if (props.devolucion || !preguntaDeDondeSalio(guardado, edicion.value.forma)) return null;
  return opcionesDeOrigen(guardado!, { aclarar: !!props.aclarar });
});
const antesDelConteo = computed(
  () =>
    !props.devolucion && edicion.value.forma === 'efectivo' && !!props.opciones.dineroGuardado?.antesDelPrimerConteo,
);
const aviso = 'rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10';
</script>

<template>
  <div class="space-y-4">
    <OpcionesDeRadio
      v-model="edicion.forma"
      columnas
      :etiqueta="devolucion ? textos.conQueDevolvieron : textos.conQue"
      :opciones="formas"
      :error="errores.forma"
    />
    <div v-if="opciones.fallo" :class="aviso" role="alert">
      <p>{{ textos.noSeTrajo }}</p>
      <BotonBase variante="secundario" pequeno class="mt-2" @click="opciones.reintentar()">Reintentar</BotonBase>
    </div>
    <OpcionesDeRadio
      v-if="origenes"
      v-model="edicion.origenDelEfectivo"
      columnas
      :etiqueta="textos.deDondeSalio"
      :opciones="origenes"
      :error="errores.origenDelEfectivo"
    />
    <template v-if="edicion.forma && edicion.forma !== 'contador'">
      <CamposDeLaForma
        v-model="edicion"
        :opciones="opciones"
        :con-bancos="modulos.conBancos"
        :con-contabilidad="modulos.conContabilidad"
        :devolucion="devolucion"
        :aclarar="aclarar"
        :errores="errores"
      />
      <div v-if="!aclarar && !(edicion.forma === 'banco' && modulos.conBancos)" class="max-w-xs">
        <CampoTexto
          v-model="edicion.fecha"
          tipo="date"
          :etiqueta="devolucion ? textos.queDiaDevolvieron : textos.queDia"
          :maximo="hoy"
          :ayuda="enTanda ? 'Si la deja vacía, es el día de cada factura.' : undefined"
          :error="errores.fecha"
        />
      </div>
      <p v-if="enTanda && modulos.conBancos" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ textos.tandaBanco }}
      </p>
      <p v-if="enTanda" class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.tandaRetencion }}</p>
      <p v-if="antesDelConteo" :class="aviso" role="status">{{ textos.antesDelPrimerConteo }}</p>
      <p v-if="otraMoneda" :class="aviso" role="status">{{ textos.otraMoneda }}</p>
      <PreguntaDeRetencion
        v-if="conRetencion"
        v-model="edicion"
        :neto="factura!.neto"
        :retenciones="factura!.retenciones"
        :errores="errores"
      />
    </template>
  </div>
</template>
