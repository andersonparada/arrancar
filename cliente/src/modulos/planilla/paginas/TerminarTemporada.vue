<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import PersonasConOtraCausa from '../componentes/temporada/PersonasConOtraCausa.vue';
import ResultadoDeLaTemporada from '../componentes/temporada/ResultadoDeLaTemporada.vue';
import SeleccionDeLaTemporada from '../componentes/temporada/SeleccionDeLaTemporada.vue';
import { idsElegidos } from '../composables/trabajadores/edicion-de-temporada';
import { TEXTO_DE_LA_CASILLA_DE_INAMOVILIDAD } from '../composables/trabajadores/edicion-de-cambios-de-ficha';
import { OPCIONES_DE_CAUSA_DEL_LOTE } from '../composables/trabajadores/causas-de-fin';
import { usarTerminarTemporada } from '../composables/trabajadores/usar-terminar-temporada';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.trabajadores;
const router = useRouter();
const t = usarTerminarTemporada();
const marcadas = computed(() => idsElegidos(t.edicion.value).length);
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.trabajadores' } };
const idsAparte = computed(() => t.aparte.value.map(({ id }) => id));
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
        <CampoSelector
          :model-value="t.edicion.value.causaDeFin"
          etiqueta="Causa de todo el lote"
          requerido
          :opciones="OPCIONES_DE_CAUSA_DEL_LOTE"
          @update:model-value="(causa) => causa && t.cambiarCausaDelLote(causa)"
        />
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Al lote solo le caben las causas que decide la finca. La renuncia, el mutuo acuerdo y las demás causas se eligen
        por persona con «Otra causa», y la renuncia y el mutuo acuerdo piden confirmar el escrito firmado.
      </p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Para contratos de temporada conviene pactarlos «por hecho» («hasta concluir la cosecha de …»): así el contrato
        termina con la cosecha y no vence por una fecha que se pueda pasar.
      </p>
      <SeleccionDeLaTemporada
        v-model:filtro="t.filtro.value"
        :personas="t.visibles.value"
        :grupos="t.grupos.value"
        :elegidas="t.edicion.value.elegidas"
        :aparte="idsAparte"
        :error="t.errores.value.personas"
        @alternar="t.alternar"
        @otra-causa="t.otraCausa"
        @marcar-todas="t.marcarVisibles"
        @desmarcar-todas="t.desmarcarVisibles"
      />
      <PersonasConOtraCausa
        v-if="t.aparte.value.length"
        :personas="t.aparte.value"
        :causas="t.edicion.value.causasPorTrabajador"
        :constancias="t.edicion.value.constanciasPorEscrito"
        :causa-del-lote="t.edicion.value.causaDeFin"
        :rechazadas="t.rechazadas.value"
        :error-de-constancias="t.errores.value.constancias"
        @causa="t.ponerCausa"
        @constancia="t.constaPorEscrito"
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
