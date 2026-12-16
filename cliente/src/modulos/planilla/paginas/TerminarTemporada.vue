<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PersonasQueNoCalzan from '../componentes/temporada/PersonasQueNoCalzan.vue';
import ResultadoDeLaTemporada from '../componentes/temporada/ResultadoDeLaTemporada.vue';
import SeleccionDeLaTemporada from '../componentes/temporada/SeleccionDeLaTemporada.vue';
import { idsElegidos } from '../composables/trabajadores/edicion-de-temporada';
import { TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD } from '../composables/trabajadores/edicion-de-cambios-de-ficha';
import { OPCIONES_DE_CAUSA_DE_FIN, opcionesPorTexto } from '../composables/trabajadores/opciones-de-trabajador';
import { usarTerminarTemporada } from '../composables/trabajadores/usar-terminar-temporada';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.trabajadores;
const router = useRouter();
const t = usarTerminarTemporada();
const causas = opcionesPorTexto(OPCIONES_DE_CAUSA_DE_FIN);
const marcadas = computed(() => idsElegidos(t.edicion.value).length);
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.trabajadores' } };
const quienesNoCalzan = computed(() =>
  t.edicion.value.sinCalzar.filter((id) => t.edicion.value.elegidas[id]).map((id) => ({ id, nombre: t.nombreDe(id) })),
);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.terminarTemporada"
      :descripcion="ventana.terminarTemporadaDescripcion"
      :volver="volver"
    />
    <ResultadoDeLaTemporada
      v-if="t.resultado.value"
      :terminadas="t.resultado.value.terminadas.length"
      :ya-terminadas="t.resultado.value.yaTerminadas.length"
      :avisos="t.avisosDelResultado.value"
      :puede-liquidar="t.puedeLiquidar.value"
      @liquidar="router.push({ name: 'planilla.planillas' })"
    />
    <p v-if="t.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <form v-else class="space-y-4" @submit.prevent="t.terminar">
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="t.edicion.value.fechaDeFin"
          etiqueta="Último día de trabajo"
          tipo="date"
          requerido
          :error="t.errores.value.fechaDeFin"
        />
        <CampoSelector v-model="t.edicion.value.causaDeFin" etiqueta="Causa" requerido :opciones="causas" />
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Para contratos de temporada conviene pactarlos «por hecho» («hasta concluir la cosecha de …»): así el contrato
        termina con la cosecha y no vence por una fecha que se pueda pasar.
      </p>
      <SeleccionDeLaTemporada
        v-model:filtro="t.filtro.value"
        :personas="t.visibles.value"
        :grupos="t.grupos.value"
        :elegidas="t.edicion.value.elegidas"
        :error="t.errores.value.personas"
        @alternar="t.alternar"
        @marcar-todas="t.marcarVisibles"
        @desmarcar-todas="t.desmarcarVisibles"
      />
      <PersonasQueNoCalzan
        v-if="quienesNoCalzan.length"
        :personas="quienesNoCalzan"
        :causas="t.edicion.value.causasPorTrabajador"
        @causa="t.ponerCausa"
        @quitar="t.quitar"
      />
      <CampoInterruptor
        v-model="t.edicion.value.confirmoSinInamovilidad"
        etiqueta="Confirmo que nadie del grupo tiene inamovilidad"
        :descripcion="TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD"
      />
      <p v-if="t.errores.value.confirmoSinInamovilidad" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ t.errores.value.confirmoSinInamovilidad }}
      </p>
      <div class="sticky bottom-0 -mx-1 flex items-center gap-3 bg-white/90 p-3 backdrop-blur dark:bg-tierra-900/90">
        <p class="mr-auto text-sm" aria-live="polite">
          {{ marcadas === 1 ? '1 persona marcada' : `${marcadas} personas marcadas` }}
        </p>
        <BotonBase tipo="submit" variante="peligro" :cargando="t.enviando.value" :deshabilitado="!marcadas"
          >Terminar relaciones</BotonBase
        >
      </div>
    </form>
  </div>
</template>
