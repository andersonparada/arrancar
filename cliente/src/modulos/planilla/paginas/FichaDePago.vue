<script setup lang="ts">
import { Ban, FileDown } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { detallesDeLaFichaDePago } from '../composables/pagos/detalles-de-pago';
import { NOMBRES_DE_ESTADO_DE_PAGO, TONOS_DE_ESTADO_DE_PAGO } from '../composables/pagos/textos-de-pagos';
import { usarFichaDePago } from '../composables/pagos/usar-ficha-de-pago';
import RecibosDeUnPago from '../componentes/pagos/RecibosDeUnPago.vue';
import VentanaDeAnulacionDePago from '../componentes/pagos/VentanaDeAnulacionDePago.vue';
import VentanaDeArchivoDeBanca from '../componentes/pagos/VentanaDeArchivoDeBanca.vue';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ pagoId: string }>();
const ficha = usarFichaDePago(props.pagoId);
const { pago, acciones, anulacion } = ficha;
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.pagos.titulo}`, ruta: { name: 'planilla.pagos' } };
const CONSECUENCIAS = [
  'Se anula el movimiento en Bancos (cheques o nota de débito).',
  'Los recibos de este pago vuelven a quedar por pagar.',
  'Si fue una entrega de efectivo, se pierden las firmas y huellas marcadas.',
];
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
        @click="anulacion.abrir"
      >
        Anular
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesDeLaFichaDePago(pago)" />
    <RecibosDeUnPago :recibos="pago.recibos" :con-entrega="pago.retiroId !== null" />

    <VentanaDeAnulacionDePago
      v-model="anulacion.edicion.value"
      :titulo="`Anular el pago ${ficha.numero.value}`"
      :consecuencias="CONSECUENCIAS"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
    <VentanaDeArchivoDeBanca :archivo="ficha.banca.archivo.value" @cerrar="ficha.banca.cerrar" />
  </div>
</template>
