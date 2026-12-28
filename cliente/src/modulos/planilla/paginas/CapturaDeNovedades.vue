<script setup lang="ts">
import { computed } from 'vue';
import { Save, Undo2, Users } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import ConceptosDeLaCaptura from '../componentes/novedades/ConceptosDeLaCaptura.vue';
import BotonDeVacaciones from '../componentes/vacaciones/BotonDeVacaciones.vue';
import EnlaceAAsistencia from '../componentes/novedades/EnlaceAAsistencia.vue';
import PincelDeLaGrilla from '../componentes/novedades/PincelDeLaGrilla.vue';
import TablaDeLaGrilla from '../componentes/novedades/TablaDeLaGrilla.vue';
import { numeroDePlanilla } from '../composables/planillas/edicion-de-planilla';
import { TOPE_DE_NOVEDADES_POR_LOTE } from '../servicios/novedades.api';
import { usarCapturaDeNovedades } from '../composables/novedades/usar-captura-de-novedades';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ planillaId: string }>();
const grilla = usarCapturaDeNovedades(props.planillaId);
const { planilla, celdas, extras, pincel, fechaDeExtras } = grilla;
const volver = computed(() => ({
  texto: planilla.value ? `Volver a la planilla ${numeroDePlanilla(planilla.value)}` : 'Volver a Planillas',
  ruta: planilla.value
    ? { name: 'planilla.planillas.ficha', params: { planillaId: props.planillaId } }
    : { name: 'planilla.planillas' },
}));
const enBorrador = computed(() => planilla.value?.estado === 'borrador');
</script>

<template>
  <p v-if="grilla.cargando.value && !planilla" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!planilla" titulo="Planilla" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_PLANILLA.capturaDeNovedades.titulo"
      :descripcion="`Planilla ${numeroDePlanilla(planilla)} · del ${formatearFecha(planilla.desde)} al ${formatearFecha(planilla.hasta)}`"
      :volver="volver"
    >
      <EnlaceAAsistencia />
      <BotonDeVacaciones v-if="enBorrador" :personas="grilla.personas.value" @guardado="grilla.recargar" />
    </EncabezadoPagina>
    <EstadoVacio
      v-if="!enBorrador"
      :icono="Undo2"
      titulo="Esta planilla ya no admite novedades"
      descripcion="Solo un borrador recibe novedades. Vuelva la planilla a borrador desde su ficha, o use una complementaria para lo olvidado."
    />
    <template v-else>
      <ConceptosDeLaCaptura :conceptos="grilla.conceptos" />
      <div class="flex flex-wrap items-end gap-4">
        <PincelDeLaGrilla v-model="pincel" />
        <CampoTexto
          v-model="fechaDeExtras"
          etiqueta="Fecha de horas extra y unidades"
          tipo="date"
          :placeholder="planilla.hasta"
          ayuda="Por omisión, el último día del período."
        />
      </div>
      <EstadoVacio
        v-if="!grilla.personas.value.length"
        :icono="Users"
        titulo="Este grupo no tiene personas activas"
        descripcion="Asigne trabajadores al grupo de pago de la planilla para poder capturar sus novedades."
      />
      <TablaDeLaGrilla
        v-else
        v-model:extras="extras"
        :personas="grilla.personas.value"
        :dias="grilla.dias.value"
        :celdas="celdas"
        :ya-registradas="grilla.yaRegistradas.value"
        :extras-registrados="grilla.extrasRegistrados.value"
        :de-cuadrilla="grilla.deCuadrilla.value"
        @marcar="grilla.marcar"
      />
      <ul
        v-if="grilla.problemas.value.length"
        class="list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-300"
        role="alert"
      >
        <li v-for="problema in grilla.problemas.value" :key="problema">{{ problema }}</li>
      </ul>
      <p v-if="grilla.demasiadas.value" class="text-sm text-red-700 dark:text-red-300" role="alert">
        Son {{ grilla.nuevas.value.length }} novedades y el máximo por envío es {{ TOPE_DE_NOVEDADES_POR_LOTE }}. Guarde
        por partes: quite {{ grilla.demasiadas.value }} y mande el resto primero.
      </p>
      <div
        class="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
      >
        <p class="text-sm" role="status">
          {{
            grilla.nuevas.value.length
              ? `${grilla.nuevas.value.length} novedades por guardar`
              : 'Sin cambios por guardar'
          }}
        </p>
        <div class="flex gap-2">
          <BotonBase variante="secundario" :deshabilitado="!grilla.nuevas.value.length" @click="grilla.descartar"
            >Descartar cambios</BotonBase
          >
          <BotonBase
            v-permiso="'planilla.planillas.calcular'"
            :icono="Save"
            :cargando="grilla.enviando.value"
            :deshabilitado="
              !grilla.nuevas.value.length || grilla.problemas.value.length > 0 || grilla.demasiadas.value > 0
            "
            @click="grilla.guardar"
          >
            Guardar novedades
          </BotonBase>
        </div>
      </div>
    </template>
  </div>
</template>
