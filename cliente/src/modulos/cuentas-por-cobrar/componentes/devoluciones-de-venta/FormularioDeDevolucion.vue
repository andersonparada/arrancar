<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { responsableQueAcepta, type Reparto } from '../../composables/devoluciones-de-venta/dinero-de-la-devolucion';
import type { EdicionDeLaDevolucion } from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';
import type { Preparada } from '../../composables/devoluciones-de-venta/usar-devolver-venta';
import { avisoDeFueraDeBodega } from '../../composables/devoluciones-de-venta/aviso-de-fuera-de-bodega';
import { fechaDeHoy } from '../../composables/reglas-de-acciones';
import {
  avisosDelSaldo,
  pideClienteDelSaldo,
  textoDelBotonDeDevolver,
} from '../../composables/devoluciones-de-venta/devolucion-certificada';
import type { BusquedaDelClienteDelSaldo } from '../../composables/devoluciones-de-venta/usar-cliente-del-saldo';
import { hayPerdida, ingredientesPerdidos } from '../../composables/devoluciones-de-venta/lo-hecho-al-momento';
import type { usarSoporteDeMerma } from '../../composables/usar-soporte-de-merma';
import { MAXIMO_DEL_MOTIVO } from '../../textos';
import AceptacionDelTurno from '../compartido/AceptacionDelTurno.vue';
import AvisosDeLaDevolucion from './AvisosDeLaDevolucion.vue';
import ClienteDelSaldo from './ClienteDelSaldo.vue';
import DineroQueSobra from './DineroQueSobra.vue';
import EntregaDelDinero from './EntregaDelDinero.vue';
import LineasPorDevolver from './LineasPorDevolver.vue';
import NotaDeLaDevolucion from './NotaDeLaDevolucion.vue';
import PerdidaDeLoDevuelto from './PerdidaDeLoDevuelto.vue';

/** Los pasos de una devolución, de arriba abajo: qué vuelve, el dinero, la nota si hubo factura y el porqué. */
const props = defineProps<{
  preparada: Preparada;
  reparto: Reparto;
  todaLaVenta: boolean;
  errores: Record<string, string>;
  enviando: boolean;
  soporte: ReturnType<typeof usarSoporteDeMerma>;
  busqueda: BusquedaDelClienteDelSaldo;
}>();
defineEmits<{ todo: []; devolver: [] }>();
const edicion = defineModel<EdicionDeLaDevolucion>({ required: true });
const sesion = usarSesion();
const datos = computed(() => props.preparada.datos);
const responsable = computed(() => responsableQueAcepta(datos.value, props.reparto, sesion.usuario?.id));
/** Con certificador la nota la pide el sistema; escrita a mano solo la de la factura transcrita. */
const conNotaEscrita = computed(() => datos.value.clase === 'formal' && !datos.value.certificador);
const porCompletar = computed(() => !!datos.value.certificador?.porCompletar);
const faltaTranscribir = computed(() => conNotaEscrita.value && !sesion.puede('cuentas-por-cobrar.dte.transcribir'));
const soloRegresaDinero = computed(() => avisoDeFueraDeBodega(datos.value.lineas, sesion));
const seDeclaraPerdida = computed(() => hayPerdida(datos.value, edicion.value));
const anularLaVenta = computed(() => ({
  name: 'cuentas-por-cobrar.venta',
  params: { ventaId: datos.value.ventaId },
  query: { anular: '1' },
}));
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="$emit('devolver')">
    <AvisosDeLaDevolucion :datos="datos" :falta-transcribir="faltaTranscribir" />
    <fieldset :disabled="porCompletar" class="min-w-0">
      <LineasPorDevolver v-model="edicion" :datos="datos" :errores="errores" @todo="$emit('todo')" />
    </fieldset>
    <PerdidaDeLoDevuelto
      v-if="seDeclaraPerdida"
      v-model="edicion.perdida"
      :ingredientes="ingredientesPerdidos(datos, edicion)"
      :archivo="soporte.archivo.value"
      :subiendo="soporte.subiendo.value"
      :puede-adjuntar="sesion.puede('cuentas-por-cobrar.ventas.anular')"
      @subir="soporte.subir"
      @quitar="soporte.quitar"
    />
    <p v-if="soloRegresaDinero" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
      {{ soloRegresaDinero }}
    </p>
    <p
      v-if="todaLaVenta && !datos.certificador && sesion.puede('cuentas-por-cobrar.ventas.anular')"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
      role="note"
    >
      Vuelve toda la venta. Si todavía se puede, es más simple
      <RouterLink class="font-medium underline" :to="anularLaVenta">Anular la venta</RouterLink>.
    </p>
    <DineroQueSobra
      v-if="reparto.total > 0"
      v-model="edicion"
      :reparto="reparto"
      :pagada-con-cheque="datos.pagadaConCheque"
      :errores="errores"
      :avisos="avisosDelSaldo(datos, reparto, edicion.clienteDelSaldo)"
    />
    <ClienteDelSaldo
      v-if="pideClienteDelSaldo(datos, reparto.aFavor)"
      v-model="edicion.clienteDelSaldo"
      :busqueda="busqueda"
      :puede-buscar="sesion.puede('cuentas-por-cobrar.ventas.crear')"
      :error="errores.clienteDelSaldo"
    />
    <EntregaDelDinero v-if="reparto.entregado > 0" v-model="edicion" :datos="datos" :errores="errores">
      <AceptacionDelTurno
        v-if="responsable"
        v-model:usuario="edicion.usuarioDelTurno"
        v-model:contrasena="edicion.contrasenaDelTurno"
        :responsable="responsable.responsable"
        de="devolución"
      />
    </EntregaDelDinero>
    <NotaDeLaDevolucion
      v-if="conNotaEscrita && reparto.total > 0"
      v-model="edicion.nota"
      :total="reparto.total"
      :hoy="fechaDeHoy()"
      :errores="errores"
    />
    <TarjetaBase>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Por qué se devuelve"
        :longitud-maxima="MAXIMO_DEL_MOTIVO"
        :error="errores.motivo"
        multilinea
        requerido
      />
    </TarjetaBase>
    <div
      class="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tierra-200 bg-white/95 px-4 py-3 dark:border-tierra-700 dark:bg-tierra-900/95"
    >
      <p class="text-sm" aria-live="polite">
        Vuelven <strong class="text-xl tabular-nums">{{ formatearMonto(centavosATexto(reparto.total)) }}</strong>
      </p>
      <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="faltaTranscribir || soporte.subiendo.value">{{
        textoDelBotonDeDevolver(datos)
      }}</BotonBase>
    </div>
  </form>
</template>
