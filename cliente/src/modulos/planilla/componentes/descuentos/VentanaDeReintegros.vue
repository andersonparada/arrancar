<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  avisoAlAnularReintegro,
  sePuedePasarAlFiniquito,
  sePuedeReintegrar,
  textoDelReintegro,
  type PermisosDeReintegros,
} from '../../composables/descuentos/reintegro-de-descuento';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import type { usarReintegros } from '../../composables/descuentos/usar-reintegros';
import CamposDelReintegro from './CamposDelReintegro.vue';
import FormularioDePagoDeReintegro from './FormularioDePagoDeReintegro.vue';
import ListaDeMovimientos from './ListaDeMovimientos.vue';

/** Lo que se le ha devuelto a la persona de un descuento: la lista, anular uno y registrar otro. */
const props = defineProps<{
  pantalla: ReturnType<typeof usarReintegros>;
  permisos: PermisosDeReintegros;
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
}>();
const { edicion, reintegros, cargando, registro, anulacion, anulando, motivoDeAnulacion } = props.pantalla;
const { pago, puedePagar } = props.pantalla;

const descuento = computed(() => edicion.value.descuento);
const conBancos = usarSesion().moduloActivo('bancos');
const avisoDeAnulacion = computed(() => {
  const estado = reintegros.value.find(({ id }) => id === anulando.value)?.estado;
  return avisoAlAnularReintegro(estado, sePuedePasarAlFiniquito(edicion.value), conBancos);
});
const puede = computed(() => (descuento.value ? sePuedeReintegrar(descuento.value, props.permisos) : false));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Reintegros del descuento" ancha @cerrar="pantalla.cerrar">
    <div v-if="descuento" class="space-y-4">
      <p class="text-sm">
        <span class="font-semibold">{{ NOMBRES_DE_CLASE[descuento.clase] }}</span> de {{ edicion.persona }}
      </p>
      <dl class="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt class="text-xs text-tierra-500">Descontado en planillas</dt>
          <dd>{{ formatearMonto(descuento.descontado) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Ya reintegrado</dt>
          <dd>{{ formatearMonto(descuento.reintegrado) }}</dd>
        </div>
        <div v-if="Number(descuento.reintegradoPorPagar ?? 0) > 0">
          <dt class="text-xs text-tierra-500">Por pagar</dt>
          <dd>{{ formatearMonto(descuento.reintegradoPorPagar) }}</dd>
        </div>
      </dl>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <p v-else-if="!reintegros.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        Todavía no hay reintegros.
      </p>
      <ListaDeMovimientos
        v-else
        v-model="motivoDeAnulacion"
        :movimientos="reintegros"
        etiqueta="Reintegros registrados"
        :texto-de="(movimiento) => textoDelReintegro(movimiento, descuento?.seDevuelveConElFiniquito)"
        :puede-anular="permisos.reintegrar"
        :anulando="anulando"
        :aviso-de-anulacion="avisoDeAnulacion"
        :error="anulacion.errores.value.motivo"
        :enviando="anulacion.enviando.value"
        @empezar="pantalla.empezarAnulacion"
        @anular="pantalla.anular"
        @cancelar="pantalla.cancelarAnulacion"
      >
        <template #acciones="{ movimiento }">
          <RouterLink
            v-if="movimiento.forma === 'efectivo'"
            :to="{
              name: 'planilla.descuentos.constancia-de-abono',
              params: { descuentoId: descuento.id, abonoId: movimiento.id },
            }"
            target="_blank"
            class="text-xs font-medium underline"
            >Constancia</RouterLink
          >
          <BotonBase
            v-if="conBancos && puedePagar && movimiento.estado === 'por_pagar' && pago.pago.value.id !== movimiento.id"
            variante="secundario"
            pequeno
            @click="pago.empezar(movimiento)"
            >Pagar</BotonBase
          >
        </template>
      </ListaDeMovimientos>
      <FormularioDePagoDeReintegro
        v-if="pago.pago.value.id"
        v-model="pago.pago.value"
        :errores="pago.errores.value"
        :enviando="pago.enviando.value"
        :cuentas="cuentas"
        :chequeras="chequeras"
        @guardar="pago.guardar"
        @cancelar="pago.cancelar"
      />
      <p
        v-if="edicion.avisoDeEmbargo"
        class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        {{ edicion.avisoDeEmbargo }}
      </p>
      <form
        v-if="puede"
        id="form-reintegro"
        class="border-t border-tierra-200 pt-3 dark:border-tierra-700"
        @submit.prevent="pantalla.guardar"
      >
        <CamposDelReintegro
          v-model="edicion"
          :errores="registro.errores.value"
          :puede-pagar="puedePagar"
          :cuentas="cuentas"
          :chequeras="chequeras"
        />
      </form>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
      <BotonBase v-if="puede" tipo="submit" form="form-reintegro" :cargando="registro.enviando.value"
        >Revisar y registrar</BotonBase
      >
    </template>
  </VentanaModal>
</template>
