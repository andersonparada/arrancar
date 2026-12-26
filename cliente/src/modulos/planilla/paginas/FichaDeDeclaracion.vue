<script setup lang="ts">
import { Ban, FileCheck, Landmark } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { fechaDeHoy } from '../composables/cifras/fecha-de-hoy';
import { detallesDeLaFichaDeDeclaracion } from '../composables/declaraciones/detalles-de-declaracion';
import {
  NOMBRES_DE_ESTADO_DE_DECLARACION,
  TONOS_DE_ESTADO_DE_DECLARACION,
} from '../composables/declaraciones/textos-de-declaraciones';
import { usarFichaDeDeclaracion } from '../composables/declaraciones/usar-ficha-de-declaracion';
import AvisosDeDeclaraciones from '../componentes/declaraciones/AvisosDeDeclaraciones.vue';
import CuotaMinimaDelIgss from '../componentes/declaraciones/CuotaMinimaDelIgss.vue';
import VentanaDePagoABanco from '../componentes/declaraciones/VentanaDePagoABanco.vue';
import VentanaDePresentacion from '../componentes/declaraciones/VentanaDePresentacion.vue';
import VentanaDeAnulacionDePago from '../componentes/pagos/VentanaDeAnulacionDePago.vue';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ declaracionId: string }>();
const ficha = usarFichaDeDeclaracion(props.declaracionId);
const { declaracion, acciones, presentacion, pago, anulacion, cuotaMinima } = ficha;
const volver = {
  texto: `Volver a ${VENTANAS_PLANILLA.declaraciones.titulo}`,
  ruta: { name: 'planilla.declaraciones' },
};
const hoy = fechaDeHoy();
</script>

<template>
  <p v-if="ficha.cargando.value && !declaracion" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!declaracion || !acciones" titulo="Declaración" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="`Declaración del IGSS: ${ficha.titulo.value}`" :volver="volver">
      <InsigniaBase :tono="TONOS_DE_ESTADO_DE_DECLARACION[declaracion.estado]">
        {{ NOMBRES_DE_ESTADO_DE_DECLARACION[declaracion.estado] }}
      </InsigniaBase>
      <BotonBase
        v-if="acciones.presentar"
        v-permiso="'planilla.declaraciones.presentar'"
        :icono="FileCheck"
        @click="presentacion.abrir"
      >
        Marcar como presentada
      </BotonBase>
      <BotonBase v-if="acciones.pagar" v-permiso="'planilla.declaraciones.pagar'" :icono="Landmark" @click="pago.abrir">
        Pagar la boleta
      </BotonBase>
      <BotonBase
        v-if="acciones.anular"
        v-permiso="'planilla.declaraciones.anular'"
        variante="peligro"
        :icono="Ban"
        @click="anulacion.abrir"
      >
        Anular
      </BotonBase>
    </EncabezadoPagina>

    <AvisosDeDeclaraciones :avisos="ficha.avisosDelPago.value" titulo="El pago quedó hecho, pero revise esto" />
    <AvisosDeDeclaraciones :avisos="declaracion.avisos" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDeDeclaracion(declaracion)" />
    <CuotaMinimaDelIgss v-if="cuotaMinima" :cuota="cuotaMinima" />

    <VentanaDePresentacion
      v-model="presentacion.edicion.value"
      :titulo="`Presentar ${ficha.titulo.value}`"
      :declaracion="declaracion"
      :errores="presentacion.errores.value"
      :enviando="presentacion.enviando.value"
      :hoy="hoy"
      @cerrar="presentacion.cerrar"
      @guardar="presentacion.guardar"
    />
    <VentanaDePagoABanco
      v-model="pago.edicion.value"
      :titulo="`Pagar la boleta de ${ficha.titulo.value}`"
      explicacion="Se paga la cifra de la boleta del portal, en un solo pago a nombre del IGSS."
      con-recargos
      :pide-motivo="ficha.pideMotivoDeRecargos.value"
      :monto="ficha.montoQueSePaga.value"
      :cuentas="ficha.medios.opcionesDeCuentas.value"
      :errores="pago.errores.value"
      :enviando="pago.enviando.value"
      :hoy="hoy"
      @cerrar="pago.cerrar"
      @guardar="pago.guardar"
    />
    <VentanaDeAnulacionDePago
      v-model="anulacion.edicion.value"
      :titulo="`Anular la declaración de ${ficha.titulo.value}`"
      :consecuencias="ficha.consecuenciasDeAnular.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
