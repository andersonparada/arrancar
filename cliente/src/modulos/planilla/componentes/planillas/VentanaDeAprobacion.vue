<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  numeroDePlanilla,
  type EdicionDeAprobacion,
  type MotivosPedidos,
} from '../../composables/planillas/edicion-de-planilla';
import type { FichaDeAprobacion, JornadasDeLaPlanilla, Planilla } from '../../servicios/planillas.api';
import type { AvisoAgrupado } from '../../composables/planillas/avisos-de-recibo';
import { detieneLaAprobacion } from '../../composables/planillas/jornadas-de-la-planilla';
import AdvertenciasDeLaPlanilla from './AdvertenciasDeLaPlanilla.vue';
import CambiosDeLaFicha from './CambiosDeLaFicha.vue';
import TrabajoEnDescansoAlAprobar from './TrabajoEnDescansoAlAprobar.vue';
import type { TrabajoEnDescanso } from '../../composables/planillas/trabajo-en-descanso';
import JornadasAlAprobar from './JornadasAlAprobar.vue';
import RevisionAntesDeAprobar from './RevisionAntesDeAprobar.vue';
import type { RevisionDeLaPlanilla } from '../../servicios/revision.api';
import AvisosDeEmbargosAlAprobar from './AvisosDeEmbargosAlAprobar.vue';

/**
 * Aprobar es la confirmación: resume la planilla (período, recibos, neto y costo), muestra qué cambió desde la última
 * aprobada y pide solo los motivos que esta planilla necesita. Una vez aprobada ya no se edita, solo se anula.
 */
const props = defineProps<{
  planilla: Planilla;
  recibos: number;
  cambios: FichaDeAprobacion | null;
  jornadas: JornadasDeLaPlanilla | null;
  /** Días sin anotar, labores sin siembra y localidades que detienen. */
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
const hayEmbargoSobreElTope = computed(() => (props.cambios?.recibosConEmbargoFijadoSobreElTope ?? 0) > 0);
const bloqueada = computed(
  () =>
    hayEmbargoSobreElTope.value ||
    detieneLaAprobacion(props.jornadas) ||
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
          <dt class="text-xs text-tierra-500">Período</dt>
          <dd>{{ formatearFecha(planilla.desde) }} al {{ formatearFecha(planilla.hasta) }}</dd>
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
        Al aprobar, la planilla queda cerrada: ya no se calcula ni se ajusta, y solo se corrige anulándola o con una
        complementaria. Quien calculó o ajustó la planilla puede no tener permitido aprobarla; en ese caso el sistema lo
        dice y debe aprobarla otra persona.
      </p>
      <TrabajoEnDescansoAlAprobar :trabajos="enDescanso" />
      <AdvertenciasDeLaPlanilla :advertencias="planilla.advertencias" />
      <AvisosDeEmbargosAlAprobar :avisos="avisosDeEmbargos" :bloquea="hayEmbargoSobreElTope" />
      <JornadasAlAprobar v-if="jornadas" :datos="jornadas" />
      <RevisionAntesDeAprobar v-if="revision" :revision="revision" />
      <CambiosDeLaFicha v-if="cambios" :ficha="cambios" />
      <CampoTexto
        v-if="pedidos.diasSinAnotar"
        v-model="edicion.motivoDiasSinAnotar"
        etiqueta="Por qué aprueba con días sin anotar"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivoDiasSinAnotar"
        ayuda="Mínimo 10 letras. Queda anotado a su nombre con la lista de personas y días. No libera de pagar un día trabajado."
      />
      <CampoTexto
        v-if="pedidos.jornadasSinRepartir"
        v-model="edicion.motivoJornadasSinRepartir"
        etiqueta="Por qué aprueba con jornadas sin repartir"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivoJornadasSinRepartir"
        ayuda="Mínimo 10 letras. Queda anotado a su nombre con la lista de jornadas."
      />
      <CampoTexto
        v-if="pedidos.bajoMinimo"
        v-model="edicion.motivoBajoMinimo"
        etiqueta="Por qué hay recibos bajo el mínimo, sin comparar o con días sin completar"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivoBajoMinimo"
        :ayuda="`${cambios?.recibosBajoElMinimo ?? 0} recibo(s) quedan debajo del mínimo de ley o del jornal pactado, o no se pudieron comparar. Mínimo 10 letras. No escriba cifras: el motivo se ve en los reportes.`"
      />
      <CampoTexto
        v-if="pedidos.sinDocumento"
        v-model="edicion.motivoSinDocumento"
        etiqueta="Por qué hay personas sin DPI pasado el plazo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivoSinDocumento"
        :ayuda="`${cambios?.recibosSinDocumentoExcedido ?? 0} recibo(s) son de personas con más días sin DPI de los permitidos. Mínimo 10 letras.`"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Todavía no</BotonBase>
      <BotonBase tipo="submit" form="form-aprobacion" :cargando="enviando" :deshabilitado="bloqueada"
        >Aprobar planilla</BotonBase
      >
    </template>
  </VentanaModal>
</template>
