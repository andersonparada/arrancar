<script setup lang="ts">
import { Ban, FileDown } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { consecuenciasDeAnularElPago } from '../composables/pagos/consecuencias-de-anular';
import { detallesDeLaFichaDePago } from '../composables/pagos/detalles-de-pago';
import { NOMBRES_DE_ESTADO_DE_PAGO, TONOS_DE_ESTADO_DE_PAGO } from '../composables/pagos/textos-de-pagos';
import { usarFichaDePago } from '../composables/pagos/usar-ficha-de-pago';
import { AVISO_DE_PAGAR_DE_NUEVO } from '../composables/pagos/correccion-de-pago';
import AvisosDelPago from '../componentes/pagos/AvisosDelPago.vue';
import VentanasDeCorreccion from '../componentes/pagos/VentanasDeCorreccion.vue';
import RecibosDeUnPago from '../componentes/pagos/RecibosDeUnPago.vue';
import VentanaDeAnulacionDePago from '../componentes/pagos/VentanaDeAnulacionDePago.vue';
import VentanaDeDeshacerEntrega from '../componentes/pagos/VentanaDeDeshacerEntrega.vue';
import VentanaDeArchivoDeBanca from '../componentes/pagos/VentanaDeArchivoDeBanca.vue';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ pagoId: string }>();
const ficha = usarFichaDePago(props.pagoId);
const { pago, acciones, anulacion, entregas, correccion } = ficha;
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.pagos.titulo}`, ruta: { name: 'planilla.pagos' } };
</script>

<template>
  <p v-if="ficha.cargando.value && !pago" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!pago || !acciones" titulo="Pago" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="`Pago ${ficha.numero.value}`" :volver="volver">
      <InsigniaBase :tono="TONOS_DE_ESTADO_DE_PAGO[pago.estado]">{{
        NOMBRES_DE_ESTADO_DE_PAGO[pago.estado]
      }}</InsigniaBase>
      <BotonBase
        v-if="acciones.archivoDeBanca"
        v-permiso="'planilla.pagos.pagar'"
        variante="secundario"
        :icono="FileDown"
        :cargando="ficha.banca.pidiendo.value"
        @click="ficha.banca.pedir"
      >
        Lista para el banco
      </BotonBase>
      <BotonBase
        v-if="acciones.anular"
        v-permiso="'planilla.pagos.anular'"
        variante="peligro"
        :icono="Ban"
        @click="correccion.alAnular"
      >
        Anular
      </BotonBase>
    </EncabezadoPagina>

    <AvisosDelPago :avisos="correccion.avisos.value" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDePago(pago)" />
    <RecibosDeUnPago
      :recibos="pago.recibos"
      :con-entrega="pago.retiroId !== null || pago.forma === 'efectivo_sin_banco'"
      :por-deshacer="entregas.recibos.value"
      @deshacer="
        entregas.ventana.abrir({ clave: $event.reciboId, nombre: $event.nombreDelTrabajador, monto: $event.monto })
      "
    />
    <VentanaDeDeshacerEntrega
      v-model="entregas.ventana.edicion.value"
      :errores="entregas.ventana.errores.value"
      :enviando="entregas.ventana.enviando.value"
      @cerrar="entregas.ventana.cerrar"
      @guardar="entregas.ventana.guardar"
    />

    <VentanaDeAnulacionDePago
      v-model="anulacion.edicion.value"
      :titulo="`Anular el pago ${ficha.numero.value}`"
      :consecuencias="[
        ...consecuenciasDeAnularElPago(pago.forma, pago.salioDelDineroGuardado),
        ...(correccion.pagaDeNuevo.value ? [AVISO_DE_PAGAR_DE_NUEVO] : []),
      ]"
      :solo-hoy="pago.salioDelDineroGuardado"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
    <VentanasDeCorreccion :correccion="correccion" />
    <VentanaDeArchivoDeBanca :archivo="ficha.banca.archivo.value" @cerrar="ficha.banca.cerrar" />
  </div>
</template>
