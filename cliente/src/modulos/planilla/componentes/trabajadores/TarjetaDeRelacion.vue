<script setup lang="ts">
import { CalendarClock, CalendarCog, FileCheck, FileText } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  detallesDeLaRelacion,
  ordenarCondiciones,
  periodoDeLaRelacion,
  type NombresDeReferencia,
} from '../../composables/trabajadores/detalles-de-trabajador';
import { relacionConCertificado } from '../../composables/trabajadores/edicion-de-certificado';
import type { Condicion, Relacion } from '../../servicios/trabajadores.api';
import TarjetaDeCondicion from './TarjetaDeCondicion.vue';

/** Una relación laboral con su contrato y sus condiciones, la más reciente primero. */
const props = defineProps<{
  relacion: Relacion;
  condiciones: Condicion[];
  nombres: NombresDeReferencia;
  verMontos: boolean;
  formas: Record<string, string>;
  /** Puede corregir y eliminar la última condición. */
  puedeEditar: boolean;
  /** Puede corregir la antigüedad y anotar los papeles del contrato (`planilla.trabajadores.editar`). */
  puedeAnotar: boolean;
  /** Puede imprimir el certificado de trabajo: ver trabajadores y ver montos (lleva el salario). */
  puedeCertificar: boolean;
}>();
defineEmits<{
  corregir: [condicion: Condicion];
  eliminar: [condicion: Condicion, anterior: Condicion | null];
  corregirAntiguedad: [];
  corregirInicio: [];
  anotarPapel: [];
  anotarEnvio: [condicion: Condicion];
  certificado: [];
}>();

const propias = (): Condicion[] =>
  ordenarCondiciones(props.condiciones.filter((c) => c.relacionId === props.relacion.id));
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-wrap items-center gap-2">
      <h3 class="text-base font-semibold">{{ periodoDeLaRelacion(relacion) }}</h3>
      <InsigniaBase :tono="relacion.fechaDeFin ? 'tierra' : 'campo'">{{
        relacion.fechaDeFin ? 'Terminada' : 'Vigente'
      }}</InsigniaBase>
    </div>
    <div v-if="puedeAnotar || (puedeCertificar && relacionConCertificado(relacion))" class="mt-2 flex flex-wrap gap-1">
      <BotonBase
        v-if="puedeCertificar && relacionConCertificado(relacion)"
        variante="fantasma"
        pequeno
        :icono="FileText"
        @click="$emit('certificado')"
      >
        Certificado de trabajo
      </BotonBase>
      <template v-if="puedeAnotar">
        <BotonBase
          v-if="!relacion.fechaDeFin"
          variante="fantasma"
          pequeno
          :icono="CalendarCog"
          @click="$emit('corregirInicio')"
        >
          Corregir fecha de ingreso
        </BotonBase>
        <BotonBase variante="fantasma" pequeno :icono="CalendarClock" @click="$emit('corregirAntiguedad')">
          Corregir antigüedad
        </BotonBase>
        <BotonBase variante="fantasma" pequeno :icono="FileCheck" @click="$emit('anotarPapel')">
          {{ relacion.contratoEscrito ? 'Envío a la DGT' : 'Constancia verbal' }}
        </BotonBase>
      </template>
    </div>
    <dl class="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="detalle in detallesDeLaRelacion(relacion)" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <h3 class="mb-2 mt-4 text-sm font-semibold">Condiciones de pago</h3>
    <ul class="space-y-2">
      <li v-for="(condicion, indice) in propias()" :key="condicion.id">
        <TarjetaDeCondicion
          :condicion="condicion"
          :nombres="nombres"
          :ver-montos="verMontos"
          :formas="formas"
          :editable="puedeEditar && indice === 0"
          :puede-anotar-envio="puedeAnotar && relacion.contratoEscrito && indice < propias().length - 1"
          @corregir="$emit('corregir', condicion)"
          @eliminar="$emit('eliminar', condicion, propias()[indice + 1] ?? null)"
          @anotar-envio="$emit('anotarEnvio', condicion)"
        />
      </li>
    </ul>
  </TarjetaBase>
</template>
