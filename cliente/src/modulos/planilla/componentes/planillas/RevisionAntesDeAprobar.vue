<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import {
  PIE_DE_LOS_DIAS,
  avisosDeDias,
  textosDeAsuetosPorVenir,
  textoDeLabores,
  textoDeLoTolerado,
  textoDeLocalidad,
  textosDePrestacionesDeMas,
} from '../../composables/planillas/avisos-de-la-revision';
import type { RevisionDeLaPlanilla } from '../../servicios/revision.api';
import DatosIncompletosAlAprobar from './DatosIncompletosAlAprobar.vue';
import PersonasSinIgss from './PersonasSinIgss.vue';

/** Lo que se avisa de una planilla calculada: localidades que detienen, personas sin IGSS, días sin anotar y labores sin siembra. */
const props = defineProps<{ revision: RevisionDeLaPlanilla; conAcciones?: boolean }>();
defineEmits<{ registrarAusencia: [] }>();
const { puede } = usarSesion();
const completa = puede('empresas.localidades.editar');
const abreDias = puede('planilla.dias-de-cuadrilla.crear');
const registra = puede('planilla.planillas.calcular');
const decide = puede('planilla.labores.editar');
const porVenir = computed(() => textosDeAsuetosPorVenir(props.revision));
const dias = computed(() => avisosDeDias(props.revision));
const labores = computed(() => textoDeLabores(props.revision.laboresSinDestino));
const deMas = computed(() => textosDePrestacionesDeMas(props.revision));
const tolerado = computed(() => textoDeLoTolerado(props.revision));
const enlace = 'font-medium text-campo-700 underline dark:text-campo-300';
</script>

<template>
  <div class="space-y-3 text-sm">
    <div
      v-for="localidad in revision.localidadesSinDepartamento"
      :key="localidad.id"
      class="rounded-xl bg-red-100 p-3 text-red-900 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <p>{{ textoDeLocalidad(localidad) }}</p>
      <template v-if="conAcciones">
        <RouterLink
          v-if="completa"
          :to="{ name: 'empresas.localidades.editar', params: { localidadId: localidad.id } }"
          class="font-medium underline"
        >
          Completar la localidad
        </RouterLink>
        <p v-else>Pídalo a quien administra la empresa.</p>
      </template>
    </div>
    <ul v-if="porVenir.length" class="space-y-1 rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10" role="status">
      <li v-for="aviso in porVenir" :key="aviso.clave">{{ aviso.texto }}</li>
    </ul>
    <DatosIncompletosAlAprobar :personas="revision.datosIncompletos ?? []" />
    <PersonasSinIgss :personas="revision.personasSinIgss" />
    <section v-if="deMas.length" class="space-y-2 rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
      <h3 class="font-medium">Aguinaldo o Bono 14 de más</h3>
      <ul class="max-h-48 space-y-1 overflow-y-auto">
        <li v-for="aviso in deMas" :key="aviso.clave">{{ aviso.texto }}</li>
      </ul>
    </section>
    <p v-if="tolerado" class="text-tierra-600 dark:text-tierra-300">{{ tolerado }}</p>
    <section v-if="dias.length" class="space-y-2 rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
      <h3 class="font-medium">Días sin anotar</h3>
      <ul class="max-h-48 space-y-1 overflow-y-auto">
        <li v-for="aviso in dias" :key="aviso.clave">
          {{ aviso.texto }}
          <RouterLink
            v-if="conAcciones && abreDias && aviso.cuadrillaId"
            :to="{ name: 'planilla.dia', query: { cuadrillaId: aviso.cuadrillaId, fecha: aviso.fecha } }"
            :class="enlace"
          >
            Abrir el día
          </RouterLink>
        </li>
      </ul>
      <p class="text-tierra-600 dark:text-tierra-300">{{ PIE_DE_LOS_DIAS }}</p>
      <BotonBase v-if="conAcciones && registra" variante="secundario" @click="$emit('registrarAusencia')">
        Registrar ausencia
      </BotonBase>
    </section>
    <p v-if="labores" class="rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
      {{ labores }}
      <RouterLink v-if="conAcciones && decide" :to="{ name: 'planilla.labores' }" :class="enlace">
        Decir en qué se trabaja
      </RouterLink>
    </p>
  </div>
</template>
