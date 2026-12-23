<script setup lang="ts">
import { Ban, Lock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  detallesDeLaFichaDeRetiro,
  detallesDeLaTarjetaDePago,
  numeroDelPago,
} from '../composables/pagos/detalles-de-pago';
import { NOMBRES_DE_ESTADO_DE_RETIRO, TONOS_DE_ESTADO_DE_RETIRO } from '../composables/pagos/textos-de-pagos';
import { usarFichaDeRetiro } from '../composables/pagos/usar-ficha-de-retiro';
import AnticiposDelRetiro from '../componentes/pagos/AnticiposDelRetiro.vue';
import AvisoDeEntregas from '../componentes/pagos/AvisoDeEntregas.vue';
import PlanillasParaRepartir from '../componentes/pagos/PlanillasParaRepartir.vue';
import AvisosDelPago from '../componentes/pagos/AvisosDelPago.vue';
import VentanaDeAnulacionDePago from '../componentes/pagos/VentanaDeAnulacionDePago.vue';
import VentanaDeLiquidacion from '../componentes/pagos/VentanaDeLiquidacion.vue';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ retiroId: string }>();
const ficha = usarFichaDeRetiro(props.retiroId);
const { retiro, acciones, anulacion, liquidacion } = ficha;
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.pagos.titulo}`, ruta: { name: 'planilla.pagos' } };
const CONSECUENCIAS = [
  'Se anula el movimiento del retiro en el banco: el efectivo vuelve al libro de bancos.',
  'Un retiro con pagos vigentes no se puede anular: primero anule esos pagos.',
  'Con anticipos entregados no se puede anular; los asignados se quitan primero',
  'Si hubo faltante, el servidor puede pedir otra persona para anular (separación de funciones).',
];
</script>

<template>
  <p v-if="ficha.cargando.value && !retiro" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!retiro || !acciones" titulo="Retiro" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="`Retiro ${ficha.numero.value}`" :volver="volver">
      <InsigniaBase :tono="TONOS_DE_ESTADO_DE_RETIRO[retiro.estado]">{{
        NOMBRES_DE_ESTADO_DE_RETIRO[retiro.estado]
      }}</InsigniaBase>
      <BotonBase
        v-if="acciones.liquidar"
        v-permiso="'planilla.pagos.pagar'"
        variante="secundario"
        :icono="Lock"
        @click="liquidacion.abrir"
      >
        Cerrar el retiro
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

    <AvisosDelPago :avisos="ficha.avisos.value" titulo="El servidor avisa" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDeRetiro(retiro)" />
    <AvisoDeEntregas :pendientes="ficha.porFirmar.value" />
    <PlanillasParaRepartir
      v-if="acciones.repartir"
      :retiro-id="retiro.id"
      :planillas="ficha.planillasPorPagar.value"
      :nombre-del-grupo="ficha.nombreDelGrupo"
    />
    <AnticiposDelRetiro :pantalla="ficha.anticipos" :retiro="retiro" />
    <section v-if="ficha.pagos.value.length" class="space-y-2" aria-label="Pagos de este retiro">
      <h2 class="font-semibold">Repartido en estos pagos</h2>
      <ul class="grid gap-3 md:grid-cols-2">
        <li v-for="pago in ficha.pagos.value" :key="pago.id">
          <TarjetaDeRegistro
            :titulo="`Pago ${numeroDelPago(pago)}`"
            :detalles="detallesDeLaTarjetaDePago(pago)"
            permiso="planilla.pagos.ver"
            :insignia="pago.estado === 'anulado' ? 'Anulado' : undefined"
            :destino="{ name: 'planilla.pagos.ficha', params: { pagoId: pago.id } }"
          />
        </li>
      </ul>
    </section>

    <VentanaDeLiquidacion
      v-if="retiro.disponible !== null"
      v-model="liquidacion.edicion.value"
      :disponible="retiro.disponible"
      :cuentas="ficha.medios.opcionesDeCuentas.value"
      :terceros="liquidacion.terceros.opciones.value"
      :cobro-permitido="liquidacion.terceros.cobroPermitido.value"
      :errores="liquidacion.errores.value"
      :enviando="liquidacion.enviando.value"
      @cerrar="liquidacion.cerrar"
      @guardar="liquidacion.guardar"
    />
    <VentanaDeAnulacionDePago
      v-model="anulacion.edicion.value"
      :titulo="`Anular el retiro ${ficha.numero.value}`"
      :consecuencias="CONSECUENCIAS"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
