<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EdicionDeGoce } from '../../composables/vacaciones/edicion-de-goce';
import type { GoceCalculado, GoceRegistrado } from '../../servicios/vacaciones.api';
import BotonesDeVacaciones from './BotonesDeVacaciones.vue';
import CamposDeGoce from './CamposDeGoce.vue';
import ResumenAntesDeGuardar from './ResumenAntesDeGuardar.vue';
import ResumenDelGoce from './ResumenDelGoce.vue';

/** Registrar vacaciones: la cuenta se ve mientras se escribe y, al guardar, queda a mano la constancia. */
const props = defineProps<{
  nombre?: string;
  personas?: OpcionDeRegistro[];
  goce: GoceCalculado | null;
  registrado: GoceRegistrado | null;
  calculando: boolean;
  fallo: string | null;
  errores: Record<string, string>;
  enviando: boolean;
  imprimiendo: boolean;
  puedePagar: boolean;
  sinPropuesta: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [conPago: boolean]; constancia: [novedadId: string] }>();
const edicion = defineModel<EdicionDeGoce>({ required: true });

const listo = computed(() => props.goce !== null && !props.goce.cruces.length);
const ofrecePago = computed(() => props.puedePagar && edicion.value.pago === 'planilla');
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="nombre ? `Vacaciones de ${nombre}` : 'Vacaciones'"
    @cerrar="emit('cerrar')"
  >
    <div v-if="registrado" class="space-y-3" role="status">
      <p class="flex gap-2 font-medium">
        <CircleCheck class="size-5 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
        Vacaciones guardadas del {{ formatearFecha(registrado.primerDia) }} al
        {{ formatearFecha(registrado.ultimoDia) }}. Regresa el {{ formatearFecha(registrado.regreso) }}.
      </p>
      <p class="text-sm">Imprima la constancia y que la firme o ponga su huella: sin ese papel no hay prueba.</p>
    </div>
    <form v-else id="form-vacaciones" class="space-y-4" @submit.prevent="emit('guardar', ofrecePago)">
      <CamposDeGoce
        v-model="edicion"
        :personas="personas"
        :goce="goce"
        :errores="errores"
        :sin-propuesta="sinPropuesta"
      />
      <p v-if="calculando" class="text-sm text-tierra-500" role="status">Haciendo la cuenta…</p>
      <p v-if="fallo" class="text-sm text-red-700 max-sm:hidden dark:text-red-300" role="alert">{{ fallo }}</p>
      <ResumenDelGoce v-if="goce" :goce="goce" :pago="edicion.pago" />
    </form>
    <template #pie>
      <div v-if="registrado" class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BotonBase variante="secundario" @click="emit('cerrar')">Cerrar</BotonBase>
        <BotonBase :icono="Printer" :cargando="imprimiendo" @click="emit('constancia', registrado.novedadId)">
          Imprimir constancia
        </BotonBase>
      </div>
      <div v-else class="flex w-full flex-col gap-2 sm:items-end">
        <ResumenAntesDeGuardar :goce="goce" :pago="edicion.pago" :fallo="fallo" />
        <BotonesDeVacaciones
          :ofrece-pago="ofrecePago"
          :listo="listo"
          :enviando="enviando"
          @cerrar="emit('cerrar')"
          @solo-guardar="emit('guardar', false)"
        />
      </div>
    </template>
  </VentanaModal>
</template>
