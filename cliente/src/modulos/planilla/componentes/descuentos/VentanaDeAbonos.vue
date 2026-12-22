<script setup lang="ts">
import { computed } from 'vue';
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { sePuedeAbonar, textoDelAbono, type PermisosDeAbonos } from '../../composables/descuentos/abono-de-descuento';
import type { usarAbonos } from '../../composables/descuentos/usar-abonos';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import CamposDelAbono from './CamposDelAbono.vue';
import ListaDeMovimientos from './ListaDeMovimientos.vue';

/** Lo que la persona ha devuelto de un anticipo o una deuda: la lista, anular uno y registrar otro. */
const props = defineProps<{
  pantalla: ReturnType<typeof usarAbonos>;
  permisos: PermisosDeAbonos;
  cuentas: OpcionBuscable<string>[];
  puedeVerCuentas: boolean;
}>();
const { edicion, abonos, cargando, registro, anulacion, anulando, motivoDeAnulacion } = props.pantalla;

const descuento = computed(() => edicion.value.descuento);
const puedeAbonar = computed(() => (descuento.value ? sePuedeAbonar(descuento.value, props.permisos) : false));
const aviso = computed(() => {
  if (!descuento.value || puedeAbonar.value) return '';
  if (descuento.value.estado !== 'vigente') return 'El descuento ya no está vigente: no recibe más abonos.';
  return '';
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Abonos del descuento" ancha @cerrar="pantalla.cerrar">
    <div v-if="descuento" class="space-y-4">
      <p class="text-sm">
        <span class="font-semibold">{{ NOMBRES_DE_CLASE[descuento.clase] }}</span> de {{ edicion.persona }}
      </p>
      <dl class="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt class="text-xs text-tierra-500">Monto total</dt>
          <dd>{{ formatearMonto(descuento.montoTotal) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Abonado</dt>
          <dd>{{ formatearMonto(descuento.abonado) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Saldo</dt>
          <dd class="font-semibold">{{ formatearMonto(descuento.saldo) }}</dd>
        </div>
      </dl>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <p v-else-if="!abonos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        Todavía no hay abonos. Cuando la persona devuelva dinero, regístrelo aquí: el saldo baja.
      </p>
      <ListaDeMovimientos
        v-else
        v-model="motivoDeAnulacion"
        :movimientos="abonos"
        etiqueta="Abonos registrados"
        :texto-de="textoDelAbono"
        :puede-anular="permisos.abonar"
        :anulando="anulando"
        aviso-de-anulacion="El saldo vuelve a subir y, si entró por depósito, Bancos anula su movimiento. Si este abono había terminado el descuento, se reabre."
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
            class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-campo-700 underline dark:text-campo-300"
          >
            <Printer class="size-3.5" aria-hidden="true" /> Constancia
          </RouterLink>
        </template>
      </ListaDeMovimientos>
      <p v-if="aviso" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">{{ aviso }}</p>
      <form
        v-if="puedeAbonar"
        id="form-abono"
        class="border-t border-tierra-200 pt-3 dark:border-tierra-700"
        @submit.prevent="pantalla.guardar"
      >
        <CamposDelAbono
          v-model="edicion"
          :errores="registro.errores.value"
          :cuentas="cuentas"
          :puede-ver-cuentas="puedeVerCuentas"
        />
      </form>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
      <BotonBase v-if="puedeAbonar" tipo="submit" form="form-abono" :cargando="registro.enviando.value"
        >Revisar y registrar</BotonBase
      >
    </template>
  </VentanaModal>
</template>
