<script setup lang="ts">
import { computed, reactive } from 'vue';
import { useRoute } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AnticipoDelCobro from '../componentes/cobros/AnticipoDelCobro.vue';
import BarraDelPago from '../componentes/pagos-en-caja/BarraDelPago.vue';
import BuscadorDeCliente from '../componentes/pagos-en-caja/BuscadorDeCliente.vue';
import CargosDelPago from '../componentes/pagos-en-caja/CargosDelPago.vue';
import ClaseDelSobrante from '../componentes/compartido/ClaseDelSobrante.vue';
import DineroDelPago from '../componentes/pagos-en-caja/DineroDelPago.vue';
import PagoSinConfirmar from '../componentes/pagos-en-caja/PagoSinConfirmar.vue';
import PagosDelTurno from '../componentes/pagos-en-caja/PagosDelTurno.vue';
import ResultadoDelPago from '../componentes/pagos-en-caja/ResultadoDelPago.vue';
import SinPoderCobrar from '../componentes/pagos-en-caja/SinPoderCobrar.vue';
import { usarCobroEnCaja } from '../composables/pagos-en-caja/usar-cobro-en-caja';
import { VENTANAS_DE_PAGOS_EN_CAJA as textos } from '../textos-de-pagos-en-caja';

/** Cobro en caja: cliente, dinero, lo que abona y el recibo. */
const route = useRoute();
const pago = reactive(usarCobroEnCaja(typeof route.query.turnoId === 'string' ? route.query.turnoId : null));
const turnos = computed(() =>
  pago.opciones.datos.turnos.map((t) => ({ valor: t.turnoId, texto: `${t.caja} · turno ${t.numero}` })),
);
const apagada = computed(() => (!pago.carteraEncendida ? 'cartera' : !pago.cajaEncendida ? 'caja' : null));
const sinTurnos = computed(() => !pago.opciones.cargando && pago.opciones.datos.turnos.length === 0);
const mensajes = computed(() => [...new Set(Object.values(pago.errores))]);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <p v-if="pago.opciones.cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <SinPoderCobrar
      v-else-if="apagada || pago.opciones.fallo || sinTurnos"
      :apagada="apagada"
      :fallo="pago.opciones.fallo"
      @reintentar="pago.opciones.cargar()"
    />
    <ResultadoDelPago v-else-if="pago.resultado" :pago="pago.resultado" @otro="pago.empezarDeNuevo()" />
    <template v-else>
      <form class="space-y-4" novalidate @submit.prevent="pago.registrar()">
        <fieldset class="space-y-4" :disabled="pago.sinConfirmar !== null">
          <TarjetaBase class="space-y-4">
            <CampoSelector
              v-if="turnos.length > 1"
              v-model="pago.edicion.turnoId"
              etiqueta="Caja"
              :opciones="turnos"
              :error="pago.errores.turnoId"
              requerido
            />
            <BuscadorDeCliente
              v-if="!pago.edicion.clienteId"
              v-model="pago.busqueda.texto"
              :resultados="pago.busqueda.resultados"
              :buscando="pago.busqueda.buscando"
              :buscado="pago.busqueda.buscado"
              @elegir="pago.elegirCliente"
            />
            <template v-else>
              <p class="flex flex-wrap items-center justify-between gap-2">
                <strong>{{ pago.deuda.deuda?.clienteNombre ?? 'Cliente elegido' }}</strong>
                <button type="button" class="text-sm font-medium underline" @click="pago.empezarDeNuevo()">
                  Cambiar de cliente
                </button>
              </p>
              <DineroDelPago
                v-model="pago.edicion"
                :medios="pago.opciones.datos.medios"
                :medio="pago.medio"
                :errores="pago.errores"
              />
            </template>
          </TarjetaBase>
          <template v-if="pago.edicion.clienteId">
            <TarjetaBase>
              <CargosDelPago
                v-model="pago.edicion.aplicado"
                :deuda="pago.deuda.deuda"
                :cargando="pago.deuda.cargando"
                :fallo="pago.deuda.fallo"
                :errores="pago.errores"
                @repartir="pago.repartir()"
                @reintentar="pago.deuda.cargar()"
              />
            </TarjetaBase>
            <TarjetaBase v-if="pago.resumen.pideClaseDelSaldo">
              <ClaseDelSobrante
                v-model="pago.edicion.claseDelSaldo"
                :sugerida="pago.opciones.datos.claseSugerida"
                :error="pago.errores.claseDelSaldoAFavor"
              />
            </TarjetaBase>
            <AnticipoDelCobro v-if="pago.resumen.esAnticipo" v-model="pago.edicion" :errores="pago.errores" />
          </template>
        </fieldset>
        <template v-if="pago.edicion.clienteId">
          <ul
            v-if="mensajes.length > 0"
            class="list-disc rounded-xl bg-red-50 p-3 pl-8 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300"
            role="alert"
          >
            <li v-for="mensaje in mensajes" :key="mensaje">{{ mensaje }}</li>
          </ul>
          <PagoSinConfirmar v-if="pago.sinConfirmar" :enviando="pago.enviando" @descartar="pago.descartar()" />
          <BarraDelPago v-else :resumen="pago.resumen" :enviando="pago.enviando" @cancelar="pago.empezarDeNuevo()" />
        </template>
      </form>
      <PagosDelTurno
        :recibos="pago.delTurno.recibos"
        :fallo="pago.delTurno.fallo"
        @reintentar="pago.delTurno.cargar()"
      />
    </template>
  </div>
</template>
