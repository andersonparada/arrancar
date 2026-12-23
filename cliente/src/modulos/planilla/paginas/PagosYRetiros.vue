<script setup lang="ts">
import { computed, ref } from 'vue';
import { HandCoins } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { fechaDeHoy } from '../composables/cifras/fecha-de-hoy';
import { encabezadoDePagos } from '../composables/pagos/encabezado-de-pagos';
import { opcionesDeEstado } from '../composables/pagos/filtros-de-pagos';
import { usarPagosYRetiros } from '../composables/pagos/usar-pagos-y-retiros';
import AvisosDelPago from '../componentes/pagos/AvisosDelPago.vue';
import ListaDePagos from '../componentes/pagos/ListaDePagos.vue';
import ListaDeRetiros from '../componentes/pagos/ListaDeRetiros.vue';
import VentanaDeRetiroNuevo from '../componentes/pagos/VentanaDeRetiroNuevo.vue';
import PestanasDeLaPlanilla from '../componentes/planillas/PestanasDeLaPlanilla.vue';
import { VENTANAS_PLANILLA } from '../textos';

const datos = usarPagosYRetiros();
const { nuevo, medios } = datos;
const pestana = ref('pagos');
/** Sin Bancos la pestaña de retiros solo sale si quedan retiros que ver. */
const conRetiros = computed(() => medios.bancosActivo || datos.retiros.value.length > 0);
const encabezado = computed(() => encabezadoDePagos(conRetiros.value));
const pestanas = computed(() => [
  { clave: 'pagos', texto: 'Pagos', cuenta: datos.pagos.value.length },
  { clave: 'retiros', texto: 'Retiros', cuenta: datos.retiros.value.length },
]);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="encabezado.titulo" :descripcion="encabezado.descripcion">
      <BotonBase v-if="medios.bancosActivo" v-permiso="'planilla.pagos.pagar'" :icono="HandCoins" @click="nuevo.abrir">
        {{ VENTANAS_PLANILLA.pagos.nuevoRetiro }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="datos.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-else>
      <div v-if="datos.avisosDelRetiro.value.length" class="space-y-2">
        <AvisosDelPago :avisos="datos.avisosDelRetiro.value" titulo="El retiro quedó abierto, pero revise esto" />
        <BotonBase variante="secundario" @click="datos.cerrarAvisosDelRetiro">Entendido</BotonBase>
      </div>
      <p
        v-if="datos.retirosAbiertos.value"
        class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        {{
          datos.retirosAbiertos.value === 1
            ? 'Hay 1 retiro abierto'
            : `Hay ${datos.retirosAbiertos.value} retiros abiertos`
        }}:
        <button
          type="button"
          class="font-medium underline"
          @click="((pestana = 'retiros'), (datos.estadoDeRetiro.value = 'abierto'))"
        >
          verlos
        </button>
      </p>
      <PestanasDeLaPlanilla v-if="conRetiros" v-model="pestana" :pestanas="pestanas" />
      <div role="tabpanel" class="space-y-3">
        <template v-if="pestana === 'pagos'">
          <CampoSelector v-model="datos.estadoDePago.value" etiqueta="Estado" :opciones="opcionesDeEstado('pago')" />
          <ListaDePagos :pagos="datos.pagosVisibles.value" :hay-filtro="datos.estadoDePago.value !== ''" />
        </template>
        <template v-else>
          <CampoSelector
            v-model="datos.estadoDeRetiro.value"
            etiqueta="Estado"
            :opciones="opcionesDeEstado('retiro')"
          />
          <ListaDeRetiros :retiros="datos.retirosVisibles.value" :hay-filtro="datos.estadoDeRetiro.value !== ''" />
        </template>
      </div>
    </template>

    <VentanaDeRetiroNuevo
      v-model="nuevo.edicion.value"
      :cuentas="medios.opcionesDeCuentas.value"
      :chequeras="medios.opcionesDeChequeras.value"
      :custodios="datos.custodios.opciones.value"
      :errores="nuevo.errores.value"
      :enviando="nuevo.enviando.value"
      :hoy="fechaDeHoy()"
      @cerrar="nuevo.cerrar"
      @guardar="nuevo.guardar"
    />
  </div>
</template>
