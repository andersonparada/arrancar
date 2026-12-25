<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, Save, Users } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import ConceptosDeLaCaptura from '../componentes/novedades/ConceptosDeLaCaptura.vue';
import FiltrosDeAsistencia from '../componentes/novedades/FiltrosDeAsistencia.vue';
import TarjetaDeAsistencia from '../componentes/novedades/TarjetaDeAsistencia.vue';
import { usarAsistenciaDeCuadrilla } from '../composables/novedades/usar-asistencia-de-cuadrilla';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.asistenciaDeCuadrilla;
const asistencia = usarAsistenciaDeCuadrilla();
const { filas, fecha, grupoDePagoId, localidadId } = asistencia;
const porGuardar = computed(() => asistencia.novedades.value.length);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <TarjetaBase>
      <FiltrosDeAsistencia
        v-model:fecha="fecha"
        v-model:grupo="grupoDePagoId"
        v-model:localidad="localidadId"
        :grupos="asistencia.grupos.value"
        :localidades="asistencia.localidades.value"
      />
      <DetallePlegable class="mt-3" :abrir="!!asistencia.conceptos.fallo.value">
        <summary class="cursor-pointer text-sm font-medium">Conceptos con los que se paga</summary>
        <div class="mt-3"><ConceptosDeLaCaptura :conceptos="asistencia.conceptos" /></div>
      </DetallePlegable>
    </TarjetaBase>

    <p v-if="asistencia.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!grupoDePagoId"
      :icono="Users"
      titulo="Elija el grupo de pago"
      descripcion="Se muestran las personas activas del grupo para anotar su asistencia."
    />
    <EstadoVacio
      v-else-if="!filas.length"
      :icono="Users"
      titulo="No hay personas en este grupo"
      descripcion="Revise el grupo y la localidad, o dé de alta a las personas en Trabajadores."
    />
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm" role="status">
          {{
            asistencia.sinMarcar.value === 0
              ? 'Todas tienen su marca.'
              : `Faltan por marcar: ${asistencia.sinMarcar.value}.`
          }}
        </p>
        <BotonBase variante="secundario" :icono="CircleCheck" @click="asistencia.marcarATodas('dia')">
          Todas vinieron el día completo
        </BotonBase>
      </div>
      <ul class="space-y-2">
        <li v-for="(fila, i) in filas" :key="fila.trabajadorId"><TarjetaDeAsistencia v-model="filas[i]!" /></li>
      </ul>
      <ul
        v-if="asistencia.problemas.value.length"
        class="list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-300"
        role="alert"
      >
        <li v-for="problema in asistencia.problemas.value" :key="problema">{{ problema }}</li>
      </ul>
    </template>

    <div
      class="sticky bottom-0 z-20 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
    >
      <div class="flex items-center justify-between gap-3">
        <p class="min-w-0 truncate text-sm" role="status">
          {{ porGuardar ? asistencia.resumen.value : 'Nada por guardar' }}
        </p>
        <BotonBase
          v-permiso="'planilla.novedades.crear'"
          :icono="Save"
          :cargando="asistencia.enviando.value"
          :deshabilitado="!porGuardar || asistencia.problemas.value.length > 0"
          @click="asistencia.guardar"
        >
          Guardar asistencia
        </BotonBase>
      </div>
    </div>
  </div>
</template>
