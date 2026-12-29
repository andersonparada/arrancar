<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  numeroDePlanilla,
  type EdicionDeAprobacion,
  type MotivosPedidos,
} from '../../composables/planillas/edicion-de-planilla';
import type { FichaDeAprobacion, JornadasDeLaPlanilla, Planilla } from '../../servicios/planillas.api';
import type { AvisoAgrupado } from '../../composables/planillas/avisos-de-recibo';
import { impideElAsuetoPorVenir } from '../../composables/planillas/avisos-de-la-revision';
import { periodoQuePaga } from '../../composables/planillas/detalles-de-planilla';
import { detieneLaAprobacion } from '../../composables/planillas/jornadas-de-la-planilla';
import AdvertenciasDeLaPlanilla from './AdvertenciasDeLaPlanilla.vue';
import CambiosDeLaFicha from './CambiosDeLaFicha.vue';
import TrabajoEnDescansoAlAprobar from './TrabajoEnDescansoAlAprobar.vue';
import type { TrabajoEnDescanso } from '../../composables/planillas/trabajo-en-descanso';
import JornadasAlAprobar from './JornadasAlAprobar.vue';
import RevisionAntesDeAprobar from './RevisionAntesDeAprobar.vue';
import type { RevisionDeLaPlanilla } from '../../servicios/revision.api';
import AvisosDeEmbargosAlAprobar from './AvisosDeEmbargosAlAprobar.vue';
import MotivosDeAprobacion from './MotivosDeAprobacion.vue';

/**
 * Aprobar es la confirmación: resume la planilla (período, recibos, neto y costo), muestra qué cambió desde la última
 * aprobada y pide solo los motivos que esta planilla necesita. Una vez aprobada ya no se edita, solo se anula.
 */
const props = defineProps<{
  planilla: Planilla;
  recibos: number;
  cambios: FichaDeAprobacion | null;
  jornadas: JornadasDeLaPlanilla | null;
  /** Días sin anotar, personas sin IGSS, labores sin siembra y localidades que detienen. */
  revision: RevisionDeLaPlanilla | null;
  /** Los avisos de embargos del cálculo, para verlos antes de aprobar. */
  avisosDeEmbargos: AvisoAgrupado[];
  enDescanso: TrabajoEnDescanso[];
  pedidos: MotivosPedidos;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAprobacion>({ required: true });
const queSePaga = computed(() => periodoQuePaga(props.planilla));
const periodo = computed(() => queSePaga.value ?? props.planilla);
const hayEmbargoSobreElTope = computed(() => (props.cambios?.recibosConEmbargoFijadoSobreElTope ?? 0) > 0);
const bloqueada = computed(
  () =>
    hayEmbargoSobreElTope.value ||
    detieneLaAprobacion(props.jornadas) ||
    impideElAsuetoPorVenir(props.revision) ||
    Boolean(props.revision?.localidadesSinDepartamento.length),
);
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Aprobar la planilla ${numeroDePlanilla(planilla)}`"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-aprobacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <dl class="grid grid-cols-2 gap-3 rounded-xl bg-tierra-50 p-3 text-sm dark:bg-tierra-800/60">
        <div>
          <dt class="text-xs text-tierra-500">{{ queSePaga ? 'Período que paga' : 'Período' }}</dt>
          <dd>{{ formatearFecha(periodo.desde) }} al {{ formatearFecha(periodo.hasta) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Pago previsto</dt>
          <dd>{{ formatearFecha(planilla.fechaDePago) }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Recibos</dt>
          <dd>{{ recibos }}</dd>
        </div>
        <div>
          <dt class="text-xs text-tierra-500">Neto a pagar</dt>
          <dd class="font-semibold">{{ formatearMonto(planilla.totalNeto) }}</dd>
        </div>
      </dl>
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Al aprobar, la planilla queda cerrada: ya no se calcula ni se ajusta, y solo se corrige anulándola{{
          queSePaga ? ' o preparando otra vez desde «Bono 14», que paga la diferencia' : ' o con una complementaria'
        }}. Quien calculó o ajustó la planilla puede no tener permitido aprobarla; en ese caso el sistema lo dice y debe
        aprobarla otra persona.
      </p>
      <TrabajoEnDescansoAlAprobar :trabajos="enDescanso" />
      <AdvertenciasDeLaPlanilla :advertencias="planilla.advertencias" />
      <AvisosDeEmbargosAlAprobar :avisos="avisosDeEmbargos" :bloquea="hayEmbargoSobreElTope" />
      <JornadasAlAprobar v-if="jornadas" :datos="jornadas" />
      <RevisionAntesDeAprobar v-if="revision" :revision="revision" />
      <CambiosDeLaFicha v-if="cambios" :ficha="cambios" />
      <MotivosDeAprobacion v-model="edicion" :pedidos="pedidos" :errores="errores" :cambios="cambios" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Todavía no</BotonBase>
      <BotonBase tipo="submit" form="form-aprobacion" :cargando="enviando" :deshabilitado="bloqueada"
        >Aprobar planilla</BotonBase
      >
    </template>
  </VentanaModal>
</template>
