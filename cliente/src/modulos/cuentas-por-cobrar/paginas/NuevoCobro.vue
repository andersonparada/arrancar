<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AvisoDeRequisito from '@/modulos/core/componentes/AvisoDeRequisito.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FraseDeQuien from '@/modulos/core/componentes/FraseDeQuien.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AnticipoDelCobro from '../componentes/cobros/AnticipoDelCobro.vue';
import ClaseDelSobrante from '../componentes/compartido/ClaseDelSobrante.vue';
import BarraDelCobro from '../componentes/cobros/BarraDelCobro.vue';
import ClienteYFormaDelCobro from '../componentes/cobros/ClienteYFormaDelCobro.vue';
import VentanaDeSegundaPersona from '../componentes/VentanaDeSegundaPersona.vue';
import ResumenDeIntereses from '../componentes/intereses/ResumenDeIntereses.vue';
import CargosDelCobro from '../componentes/cobros/CargosDelCobro.vue';
import DineroDelCobro from '../componentes/cobros/DineroDelCobro.vue';
import ResultadoDelCobro from '../componentes/cobros/ResultadoDelCobro.vue';
import RetencionesDelCobro from '../componentes/cobros/RetencionesDelCobro.vue';
import { usarNuevoCobro } from '../composables/cobros/usar-nuevo-cobro';
import { documentoDeLaRuta } from '../composables/venta-con-factura/cobrar-ahora';
import { VENTANAS_DE_COBROS } from '../textos-de-cobros';

/** Cobrar: cliente, forma, facturas que cubre, retenciones y cómo se recibió el dinero; al guardar, el recibo. */
const route = useRoute();
const router = useRouter();
const desdeLaRuta = typeof route.query.clienteId === 'string' ? route.query.clienteId : null;
const cobro = usarNuevoCobro(desdeLaRuta, documentoDeLaRuta(route.query));
const { edicion, cuenta, resumen, errores } = cobro;
const sinDinero = computed(() => edicion.forma === 'solo_retenciones');
// Las retenciones se guardan en Libro de ventas: sin él no se ofrecen.
const conRetenciones = computed(() => cobro.entorno.value.libroDeVentasActivo);
const volver = { texto: VENTANAS_DE_COBROS.titulo, ruta: { name: 'cuentas-por-cobrar.cobros' } };
const mensajesDeError = computed(() => Object.values(errores.value));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_DE_COBROS.nuevo"
      :descripcion="VENTANAS_DE_COBROS.descripcionDelNuevo"
      :volver="volver"
    />
    <ResultadoDelCobro v-if="cobro.resultado.value" :cobro="cobro.resultado.value" @otro="cobro.cobrarOtro" />

    <template v-else>
      <AvisoDeRequisito v-if="cobro.aviso.value" :mensaje="cobro.aviso.value" quien-lo-hace="soporte" />
      <form v-if="cobro.hayFormas.value" class="space-y-4" novalidate @submit.prevent="cobro.registrar">
        <ClienteYFormaDelCobro
          v-model:cliente-id="edicion.clienteId"
          v-model:forma="edicion.forma"
          :clientes="cobro.clientes"
          :formas="cobro.formas.value"
          :ayuda="cobro.ayudaDeEfectivo.value"
          :error="errores.clienteId"
        />

        <template v-if="edicion.clienteId">
          <TarjetaBase v-if="!sinDinero">
            <CargosDelCobro
              v-model="edicion.aplicado"
              v-model:perdonadas="edicion.perdonadas"
              v-model:automaticos="edicion.automaticos"
              :retenidos="cobro.retenidos.value"
              :faltantes="cobro.faltantes.value"
              :cargos="cuenta.cargos.value"
              :cargando="cuenta.cargando.value"
              :fallo="cuenta.fallo.value"
              :errores="errores"
              :puede-repartir="cuenta.cargos.value.length > 0"
              @repartir="cobro.repartir"
              @reintentar="cuenta.reintentar"
            />
          </TarjetaBase>
          <ResumenDeIntereses :intereses="cobro.intereses.datos.value" :cliente-id="edicion.clienteId" />
          <TarjetaBase v-if="conRetenciones">
            <RetencionesDelCobro
              v-model="cobro.edicion"
              :cargos="cuenta.cargos.value"
              :disponibles="cuenta.retenciones.value"
              :error="errores.retenciones"
              :aviso="cuenta.avisoDeRetenciones.value"
              @reintentar="cuenta.reintentar"
              @agregar="cobro.agregarRetencion()"
              @quitar="cobro.quitarRetencion"
            />
          </TarjetaBase>
          <p v-if="cobro.ayudaDeRetenciones.value" class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ cobro.ayudaDeRetenciones.value }} <FraseDeQuien quien="soporte" />
          </p>
          <TarjetaBase v-if="!sinDinero" class="space-y-4">
            <h2 class="font-semibold">Cómo se recibió el dinero</h2>
            <DineroDelCobro
              v-model="cobro.edicion"
              :medios="cobro.medios.value"
              :cuentas="cobro.cuentas.opciones.value"
              :aplicado-centavos="resumen.aplicadoCentavos"
              :errores="errores"
              :aviso-de-cuentas="cobro.cuentas.motivoDeFalla.value"
            />
          </TarjetaBase>
          <TarjetaBase v-if="cobro.pideClase.value">
            <ClaseDelSobrante
              v-model="cobro.edicion.claseDelSaldo"
              :sugerida="cobro.claseSugerida.value"
              :error="errores.claseDelSaldoAFavor"
            />
          </TarjetaBase>
          <AnticipoDelCobro v-if="resumen.esAnticipo" v-model="cobro.edicion" :errores="errores" />

          <ul
            v-if="mensajesDeError.length > 0"
            class="list-disc space-y-1 rounded-xl bg-red-50 p-3 pl-8 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300"
            role="alert"
          >
            <li v-for="mensaje in mensajesDeError" :key="mensaje">{{ mensaje }}</li>
          </ul>
          <BarraDelCobro
            :resumen="resumen"
            :sin-dinero="sinDinero"
            :enviando="cobro.enviando.value"
            @cancelar="router.back()"
          />
        </template>
      </form>
    </template>
    <VentanaDeSegundaPersona :autorizacion="cobro.segunda.ventana" />
  </div>
</template>
