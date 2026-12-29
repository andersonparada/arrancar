<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EnlaceAPartida from '@/modulos/core/componentes/EnlaceAPartida.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import SeccionesEnLaFicha from '@/modulos/core/componentes/SeccionesEnLaFicha.vue';
import AvisoDeFaltas from '../componentes/faltas/AvisoDeFaltas.vue';
import DiasEnDescanso from '../componentes/dias-en-descanso/DiasEnDescanso.vue';
import PendientesDeLaPlanilla from '../componentes/dias-pendientes/PendientesDeLaPlanilla.vue';
import AdvertenciasDeLaPlanilla from '../componentes/planillas/AdvertenciasDeLaPlanilla.vue';
import AvisoDePrestacionSinAprobar from '../componentes/planillas/AvisoDePrestacionSinAprobar.vue';
import CambioDeFechaDePago from '../componentes/planillas/CambioDeFechaDePago.vue';
import AccionesDeLaPlanilla from '../componentes/planillas/AccionesDeLaPlanilla.vue';
import AvisosDeAnulacionYVacaciones from '../componentes/planillas/AvisosDeAnulacionYVacaciones.vue';
import PanelesDeLaPlanilla from '../componentes/planillas/PanelesDeLaPlanilla.vue';
import RevisionAntesDeAprobar from '../componentes/planillas/RevisionAntesDeAprobar.vue';
import PestanasDeLaPlanilla from '../componentes/planillas/PestanasDeLaPlanilla.vue';
import TotalesDeLaPlanilla from '../componentes/planillas/TotalesDeLaPlanilla.vue';
import VentanasDeLaPlanilla from '../componentes/planillas/VentanasDeLaPlanilla.vue';
import { detallesDeLaFicha, pagaDiasTrabajados } from '../composables/planillas/detalles-de-planilla';
import {
  NOMBRES_DE_ESTADO_DE_PLANILLA,
  TONOS_DE_ESTADO,
  numeroDePlanilla,
} from '../composables/planillas/edicion-de-planilla';
import { usarFichaDePlanilla } from '../composables/planillas/usar-ficha-de-planilla';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ planillaId: string }>();
const ficha = usarFichaDePlanilla(props.planillaId);
// Desde los pasos para anular unas vacaciones se llega directo a los pagos.
const pestana = ref(useRoute()?.query.pestana === 'pagos' ? 'pagos' : 'recibos');
const { planilla, acciones } = ficha;
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.planillas.titulo}`, ruta: { name: 'planilla.planillas' } };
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

    <p v-if="ficha.sugerencia.value" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      {{ ficha.sugerencia.value }}
    </p>
    <AvisoDePrestacionSinAprobar :planilla="planilla" />
    <SeccionesEnLaFicha
      v-if="planilla.estado === 'aprobada' && ['aguinaldo', 'bono_14'].includes(planilla.tipo)"
      en="prestacion-aprobada"
      :registro-id="planilla.id"
    />
    <AdvertenciasDeLaPlanilla :advertencias="planilla.advertencias" />
    <DatosDelRegistro
      :detalles="detallesDeLaFicha(planilla, ficha.nombreDelGrupo(planilla.grupoDePagoId), ficha.recibos.value)"
    />
    <CambioDeFechaDePago
      v-if="ficha.fechaDePago.sePuede.value"
      :fecha-de-pago="planilla.fechaDePago"
      :error="ficha.fechaDePago.errores.value.fechaDePago"
      :enviando="ficha.fechaDePago.enviando.value"
      @guardar="ficha.fechaDePago.guardar"
    />
    <EnlaceAPartida :key="planilla.estado" origen="planilla.planillas" :documento-id="planillaId" />
    <TotalesDeLaPlanilla
      v-if="ficha.veMontos && planilla.totalNeto !== null"
      :planilla="planilla"
      :recibos="ficha.recibos.value.length"
    />

    <PendientesDeLaPlanilla
      v-if="pagaDiasTrabajados(planilla.tipo) && planilla.estado !== 'anulada'"
      :desde="planilla.desde"
      :hasta="planilla.hasta"
      :calculada="planilla.estado === 'calculada'"
      @cambio="ficha.recargar"
    />
    <AvisoDeFaltas
      v-if="pagaDiasTrabajados(planilla.tipo) && planilla.estado !== 'anulada'"
      :desde="planilla.desde"
      :hasta="planilla.hasta"
      :grupo-de-pago-id="planilla.grupoDePagoId"
    />
    <AvisosDeAnulacionYVacaciones :ficha="ficha" @ver-pagos="pestana = 'pagos'" />
    <DiasEnDescanso
      v-if="ficha.diasEnDescanso.value"
      :planilla-id="planilla.id"
      :panel="ficha.diasEnDescanso.value"
      :conceptos="ficha.listas.conceptos.value"
      :aprobada="planilla.estado !== 'calculada'"
      @cambio="ficha.recargar"
    />
    <RevisionAntesDeAprobar
      v-if="ficha.revision.value"
      :revision="ficha.revision.value"
      con-acciones
      @registrar-ausencia="ficha.registrarAusencia"
    />
    <PestanasDeLaPlanilla v-model="pestana" :pestanas="ficha.pestanas.value" />
    <PanelesDeLaPlanilla :ficha="ficha" :pestana="pestana" />
    <VentanasDeLaPlanilla :ficha="ficha" />
  </div>
</template>
