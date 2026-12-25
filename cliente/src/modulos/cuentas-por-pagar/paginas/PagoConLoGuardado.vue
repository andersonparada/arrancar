<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import BarraDelReparto from '../componentes/BarraDelReparto.vue';
import PorQueNoHayQuePagar from '../componentes/PorQueNoHayQuePagar.vue';
import ProveedorDelReparto from '../componentes/ProveedorDelReparto.vue';
import ResultadoDelPago from '../componentes/ResultadoDelPago.vue';
import { fechaDeHoy } from '../composables/dinero';
import { MAXIMO_DEL_MOTIVO_DE_LO_GUARDADO } from '../composables/pagos/lo-guardado';
import { usarPagoConLoGuardado } from '../composables/pagos/usar-pago-con-lo-guardado';
import { VENTANAS_CUENTAS_POR_PAGAR } from '../textos';
import { TEXTOS_DE_LO_GUARDADO as textos } from '../textos-de-lo-guardado';

/** Pagar a un proveedor con el efectivo cobrado sin caja: el pago y la salida del dinero, en un solo acto. */
const route = useRoute();
const router = useRouter();
const texto = (valor: unknown): string | undefined => (typeof valor === 'string' && valor ? valor : undefined);
const pago = usarPagoConLoGuardado({
  proveedorId: texto(route.query.proveedorId),
  contrasenaId: texto(route.query.contrasenaId),
});
const volver = { texto: VENTANAS_CUENTAS_POR_PAGAR.pagos.titulo, ruta: { name: 'cuentas-por-pagar.pagos' } };
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" :volver="volver" />

    <ResultadoDelPago v-if="pago.resultado.value" :pago="pago.resultado.value" @otro="pago.pagarOtro" />
    <form v-else class="space-y-4" novalidate @submit.prevent="pago.registrar">
      <TarjetaBase class="space-y-3">
        <CampoSelector
          :model-value="pago.proveedor.value?.proveedorId ?? ''"
          etiqueta="Proveedor al que se le paga"
          requerido
          :deshabilitado="pago.enviando.value"
          :opciones="pago.opciones.value"
          @update:model-value="pago.elegir(String($event ?? ''))"
        />
        <PorQueNoHayQuePagar v-if="pago.sinProveedores.value" />
      </TarjetaBase>

      <ProveedorDelReparto
        v-for="(proveedor, indice) in pago.proveedores"
        :key="proveedor.proveedorId"
        v-model="pago.proveedores[indice]!"
        :errores="pago.errores.value"
        :puede-saldar="false"
        :puede-sin-bancarizar="pago.puedeSinBancarizar.value"
        :hoy="fechaDeHoy()"
        unico
      />

      <TarjetaBase v-if="pago.proveedor.value" class="space-y-3">
        <CampoTexto
          v-model="pago.motivo.value"
          etiqueta="Motivo"
          multilinea
          :requerido="pago.pideMotivo.value"
          :longitud-maxima="MAXIMO_DEL_MOTIVO_DE_LO_GUARDADO"
          :ayuda="textos.ayudaDelMotivo"
          :error="pago.errores.value.motivo"
        />
        <ul class="space-y-1 text-sm text-tierra-600 dark:text-tierra-300" role="note">
          <li>{{ textos.antesDeContar }}</li>
          <li>{{ textos.faltanteAjustado }}</li>
        </ul>
      </TarjetaBase>

      <BarraDelReparto
        v-if="pago.proveedor.value"
        :total="pago.total.value"
        :proveedores="1"
        :documentos="pago.documentos.value"
        :enviando="pago.enviando.value"
        unico
        @cancelar="router.back()"
      />
    </form>
  </div>
</template>
