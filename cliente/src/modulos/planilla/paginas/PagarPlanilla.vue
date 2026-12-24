<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, HandCoins } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { numeroDePlanilla } from '../composables/planillas/edicion-de-planilla';
import { usarPagarPlanilla } from '../composables/pagos/usar-pagar-planilla';
import AvisoDeEmbargoAlPagar from '../componentes/pagos/AvisoDeEmbargoAlPagar.vue';
import FormasDePago from '../componentes/pagos/FormasDePago.vue';
import MedioDelPago from '../componentes/pagos/MedioDelPago.vue';
import RecibosParaPagar from '../componentes/pagos/RecibosParaPagar.vue';
import ResultadoDelPago from '../componentes/pagos/ResultadoDelPago.vue';

const props = defineProps<{ planillaId: string }>();
const pago = usarPagarPlanilla(props.planillaId);
const { planilla, edicion, eleccion, medios } = pago;
const volver = computed(() => ({
  texto: 'Volver a la planilla',
  ruta: { name: 'planilla.planillas.ficha', params: { planillaId: props.planillaId } },
}));
const total = computed(() =>
  eleccion.total.value === null ? '' : formatearMonto(centavosATexto(eleccion.total.value)),
);
</script>

<template>
  <p v-if="pago.cargando.value && !planilla" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!planilla" titulo="Planilla" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="`Pagar la planilla ${numeroDePlanilla(planilla)}`"
      :descripcion="pago.nombreDelGrupo(planilla.grupoDePagoId)"
      :volver="volver"
    />
    <ResultadoDelPago
      v-if="pago.resultado.value"
      :resultado="pago.resultado.value"
      :planilla-id="planillaId"
      :faltan="eleccion.pendientes.value.length"
      @seguir="pago.nuevoPago"
    />
    <EstadoVacio
      v-else-if="planilla.estado !== 'aprobada' || !eleccion.pendientes.value.length"
      :icono="CircleCheck"
      titulo="No hay recibos por pagar"
      descripcion="Se paga una planilla aprobada. Si ya lo está, todos sus recibos ya tienen su pago."
    />
    <form v-else id="form-pago" class="space-y-5" @submit.prevent="pago.pagar">
      <AvisoDeEmbargoAlPagar :es-finiquito="planilla.tipo === 'finiquito'" :bloqueo="pago.bloqueo.value" />
      <FormasDePago v-model="edicion.forma" :formas="pago.formas" />
      <TarjetaBase class="space-y-4">
        <MedioDelPago
          v-model="edicion"
          :cuentas="medios.opcionesDeCuentas.value"
          :chequeras="medios.opcionesDeChequeras.value"
          :retiros="pago.retiros.value"
          :errores="pago.errores.value"
          :puede-ver-medios="medios.puedeVerCuentas && medios.puedeVerChequeras"
        />
      </TarjetaBase>
      <RecibosParaPagar
        v-model="edicion.recibos"
        v-model:constancias="edicion.constancias"
        v-model:busqueda="eleccion.busqueda.value"
        :recibos="eleccion.visibles.value"
        :total="eleccion.pendientes.value.length"
        :con-constancia="edicion.forma === 'sin_banco'"
        :error="pago.errores.value.recibos ?? pago.errores.value.constancias"
        @alternar="eleccion.alternar"
        @todos="eleccion.todos"
        @ninguno="eleccion.ninguno"
      />
      <p
        v-if="pago.excesoDelRetiro.value"
        class="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
        role="status"
      >
        {{ pago.excesoDelRetiro.value }}
      </p>
      <div
        class="sticky bottom-0 z-20 flex items-center justify-between gap-3 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
      >
        <p class="min-w-0 text-sm" aria-live="polite">
          <strong>{{ edicion.recibos.length }}</strong> {{ edicion.recibos.length === 1 ? 'persona' : 'personas' }}
          <template v-if="total"
            >· <strong>{{ total }}</strong></template
          >
        </p>
        <BotonBase tipo="submit" form="form-pago" :icono="HandCoins" :cargando="pago.enviando.value">Pagar</BotonBase>
      </div>
    </form>
  </div>
</template>
