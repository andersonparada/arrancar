<script setup lang="ts">
import { computed, ref } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AccionesDeLaPlanilla from '../componentes/planillas/AccionesDeLaPlanilla.vue';
import AvisosDeLaPlanilla from '../componentes/planillas/AvisosDeLaPlanilla.vue';
import CostoDeLaPlanilla from '../componentes/planillas/CostoDeLaPlanilla.vue';
import NovedadesDeLaPlanilla from '../componentes/planillas/NovedadesDeLaPlanilla.vue';
import PagosDeLaPlanilla from '../componentes/pagos/PagosDeLaPlanilla.vue';
import PestanasDeLaPlanilla from '../componentes/planillas/PestanasDeLaPlanilla.vue';
import RecibosDeLaPlanilla from '../componentes/planillas/RecibosDeLaPlanilla.vue';
import TotalesDeLaPlanilla from '../componentes/planillas/TotalesDeLaPlanilla.vue';
import VentanasDeLaPlanilla from '../componentes/planillas/VentanasDeLaPlanilla.vue';
import { detallesDeLaFicha } from '../composables/planillas/detalles-de-planilla';
import {
  NOMBRES_DE_ESTADO_DE_PLANILLA,
  TONOS_DE_ESTADO,
  numeroDePlanilla,
} from '../composables/planillas/edicion-de-planilla';
import { usarFichaDePlanilla } from '../composables/planillas/usar-ficha-de-planilla';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ planillaId: string }>();
const ficha = usarFichaDePlanilla(props.planillaId);
const pestana = ref('recibos');
const { planilla, acciones } = ficha;
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.planillas.titulo}`, ruta: { name: 'planilla.planillas' } };
const sugerencia = computed(() => {
  if (planilla.value?.estado === 'borrador') return 'Capture las novedades del período y luego calcule la planilla.';
  if (planilla.value?.estado !== 'calculada') return null;
  const n = ficha.porRevisar.value;
  return n
    ? `Hay ${n} ${n === 1 ? 'recibo' : 'recibos'} con avisos por revisar antes de aprobar.`
    : 'Revise los recibos y apruebe la planilla.';
});
</script>

<template>
  <p v-if="ficha.cargando.value && !planilla" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!planilla || !acciones" titulo="Planilla" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="`Planilla ${numeroDePlanilla(planilla)}`"
      :descripcion="ficha.nombreDelGrupo(planilla.grupoDePagoId)"
      :volver="volver"
    >
      <InsigniaBase :tono="TONOS_DE_ESTADO[planilla.estado]">{{
        NOMBRES_DE_ESTADO_DE_PLANILLA[planilla.estado]
      }}</InsigniaBase>
      <AccionesDeLaPlanilla
        :acciones="acciones"
        :estado="planilla.estado"
        :ve-montos="ficha.veMontos"
        :trabajando="ficha.trabajando.value"
        @calcular="ficha.calcular"
        @aprobar="ficha.aprobacion.abrir"
        @pagar="ficha.irAPagar"
        @volver-a-borrador="ficha.volverABorrador"
        @anular="ficha.anulacion.abrir"
        @descartar="ficha.descartar"
        @complementaria="ficha.crearComplementaria"
      />
    </EncabezadoPagina>

    <p v-if="sugerencia" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      {{ sugerencia }}
    </p>
    <DatosDelRegistro :detalles="detallesDeLaFicha(planilla, ficha.nombreDelGrupo(planilla.grupoDePagoId))" />
    <TotalesDeLaPlanilla
      v-if="ficha.veMontos && planilla.totalNeto !== null"
      :planilla="planilla"
      :recibos="ficha.recibos.value.length"
    />

    <PestanasDeLaPlanilla v-model="pestana" :pestanas="ficha.pestanas.value" />
    <div role="tabpanel">
      <RecibosDeLaPlanilla
        v-if="pestana === 'recibos'"
        :recibos="ficha.recibos.value"
        :estado="planilla.estado"
        :puede-ajustar="ficha.puedeAjustar.value"
        :nombre-del-concepto="ficha.nombreDelConcepto"
        @ajustar="(recibo, linea) => ficha.ajuste.abrir(ficha.abrirAjuste(recibo, linea))"
      />
      <NovedadesDeLaPlanilla
        v-else-if="pestana === 'novedades'"
        :planilla-id="planilla.id"
        :novedades="ficha.novedades.value"
        :nombre-de-la-persona="ficha.nombreDeLaPersona"
        :puede-capturar="acciones.capturarNovedades"
        :puede-anular="ficha.puedeAnularNovedades.value"
        :puede-pagar-prestaciones="ficha.puedeAnularNovedades.value && ficha.pagoDePrestacion.puede.value"
        @anular="ficha.anulacionDeNovedad.anular"
        @pagar-prestacion="ficha.pagoDePrestacion.abrir"
      />
      <AvisosDeLaPlanilla
        v-else-if="pestana === 'avisos'"
        :avisos="ficha.avisos.value"
        :calculada="planilla.estado !== 'borrador'"
      />
      <PagosDeLaPlanilla
        v-else-if="pestana === 'pagos'"
        :planilla-id="planilla.id"
        :pagos="ficha.pagos.value ?? []"
        :por-pagar="ficha.porPagar.value"
        :puede-pagar="ficha.puedePagar.value"
      />
      <CostoDeLaPlanilla
        v-else
        :costo="ficha.costo.value"
        :ve-montos="ficha.veMontos"
        :calculada="planilla.estado !== 'borrador'"
      />
    </div>
    <VentanasDeLaPlanilla :ficha="ficha" />
  </div>
</template>
