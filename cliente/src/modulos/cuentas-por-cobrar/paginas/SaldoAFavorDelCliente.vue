<script setup lang="ts">
import { PiggyBank } from 'lucide-vue-next';
import { useRoute, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import BarraDeAplicacion from '../componentes/aplicaciones/BarraDeAplicacion.vue';
import FacturasParaAplicar from '../componentes/aplicaciones/FacturasParaAplicar.vue';
import SaldosDisponibles from '../componentes/saldos/SaldosDisponibles.vue';
import VentanaDeCruce from '../componentes/saldos/VentanaDeCruce.vue';
import { rutaParaAplicar } from '../composables/aplicaciones/edicion-de-aplicacion';
import { usarSaldoAFavor } from '../composables/saldos/usar-saldo-a-favor';
import { VENTANAS_DE_SALDOS } from '../textos-de-saldos';

/** Saldos a favor: cliente, lo que tiene a favor y aplicarlo a facturas, cruzarlo o devolverlo. */
const route = useRoute();
const router = useRouter();
const pantalla = usarSaldoAFavor(typeof route.query.clienteId === 'string' ? route.query.clienteId : null);
const { permisos, clienteId, saldo, aplicar, cruce } = pantalla;
const devolver = (origen: string) =>
  router.push({ name: 'cuentas-por-cobrar.devoluciones.nueva', query: { clienteId: clienteId.value, origen } });
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="VENTANAS_DE_SALDOS.saldoAFavor" :descripcion="VENTANAS_DE_SALDOS.descripcionDelSaldo" />
    <TarjetaBase class="space-y-4">
      <CampoSelector v-model="clienteId" etiqueta="Cliente" :opciones="pantalla.clientes.opciones.value" requerido />
      <p v-if="saldo.favor.cargando.value" class="text-sm text-tierra-500" role="status">Buscando…</p>
      <div v-else-if="saldo.favor.fallo.value" class="flex flex-wrap items-center gap-2 text-sm" role="alert">
        <span class="text-red-700 dark:text-red-400">{{ saldo.favor.fallo.value }}</span>
        <BotonBase variante="secundario" pequeno @click="saldo.recargar">Reintentar</BotonBase>
      </div>
      <p v-else-if="saldo.favor.datos.value" class="text-sm" aria-live="polite">
        Total a favor: <strong class="text-xl">{{ formatearMonto(saldo.favor.datos.value.total) }}</strong>
      </p>
    </TarjetaBase>
    <EstadoVacio
      v-if="
        saldo.favor.datos.value && saldo.favor.datos.value.recibos.length + saldo.favor.datos.value.notas.length === 0
      "
      :icono="PiggyBank"
      titulo="Este cliente no tiene saldo a favor"
      descripcion="Queda a favor lo que un cliente paga de más, los anticipos y las notas de crédito sin aplicar."
    />
    <SaldosDisponibles
      v-else-if="saldo.favor.datos.value"
      :saldo="saldo.favor.datos.value"
      :puede-aplicar="permisos.aplicar.value && permisos.verDocumentos.value"
      :puede-devolver="permisos.devolver.value"
      :cruzables="(recibo) => permisos.cruzar.value && cruce.hayPara(recibo)"
      :elegido="aplicar.elegidoId.value"
      @aplicar="aplicar.elegidoId.value = $event.cobroId"
      @cruzar="cruce.pedir"
      @aplicar-nota="router.push(rutaParaAplicar(clienteId!, $event))"
      @devolver="devolver"
    />
    <form v-if="aplicar.recibo.value" class="space-y-4" novalidate @submit.prevent="aplicar.aplicar">
      <TarjetaBase>
        <FacturasParaAplicar
          v-model="aplicar.montos.value"
          origen="recibo"
          :compatibles="aplicar.reparto.value.compatibles"
          :incompatibles="aplicar.reparto.value.incompatibles"
          :errores="aplicar.errores.value"
          @repartir="aplicar.repartir"
        />
        <p v-if="aplicar.errores.value.aplicaciones" class="mt-3 text-sm text-red-700 dark:text-red-400" role="alert">
          {{ aplicar.errores.value.aplicaciones }}
        </p>
      </TarjetaBase>
      <BarraDeAplicacion
        :resumen="aplicar.resumen.value"
        :enviando="aplicar.enviando.value"
        texto-del-boton="Aplicar el saldo"
        @cancelar="aplicar.elegidoId.value = null"
      />
    </form>
    <VentanaDeCruce :cruce="cruce" />
  </div>
</template>
