<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  conTipoDeContrato,
  pideFechaDeFin,
  type EdicionDeRelacion,
} from '../../composables/trabajadores/edicion-de-relacion';
import {
  OPCIONES_DE_MODALIDAD,
  OPCIONES_DE_TIPO_DE_CONTRATO,
} from '../../composables/trabajadores/opciones-de-trabajador';
import type { TipoDeContrato } from '../../servicios/trabajadores.api';

/** La relación laboral: desde cuándo trabaja y con qué contrato. El tipo de contrato lo propone el puesto. */
defineProps<{ errores: Record<string, string> }>();
const relacion = defineModel<EdicionDeRelacion>({ required: true });

const contratos = (Object.keys(OPCIONES_DE_TIPO_DE_CONTRATO) as TipoDeContrato[]).map((valor) => ({
  valor,
  texto: OPCIONES_DE_TIPO_DE_CONTRATO[valor],
}));
const modalidades = Object.entries(OPCIONES_DE_MODALIDAD).map(([valor, texto]) => ({ valor, texto }));
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="relacion.fechaDeInicio"
        etiqueta="Empieza a trabajar"
        tipo="date"
        requerido
        :error="errores.fechaDeInicio"
      />
      <CampoSelector
        :model-value="relacion.tipoDeContrato"
        etiqueta="Tipo de contrato"
        requerido
        :opciones="contratos"
        :error="errores.tipoDeContrato"
        @update:model-value="(tipo) => (relacion = conTipoDeContrato(relacion, tipo as TipoDeContrato))"
      />
    </div>

    <template v-if="pideFechaDeFin(relacion)">
      <CampoSelector
        v-if="relacion.tipoDeContrato === 'plazo_fijo'"
        v-model="relacion.modalidadDelPlazo"
        etiqueta="El plazo vence"
        requerido
        :opciones="modalidades"
        :error="errores.modalidadDelPlazo"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Para trabajo de temporada conviene pactar el contrato «por hecho» («hasta concluir la cosecha de …»): así
        termina con la cosecha y no vence por una fecha que se pueda pasar (CT art. 25, inciso b).
      </p>
      <CampoTexto
        v-if="relacion.modalidadDelPlazo === 'hecho' && relacion.tipoDeContrato === 'plazo_fijo'"
        v-model="relacion.descripcionDelHecho"
        etiqueta="Qué hecho le pone fin"
        requerido
        placeholder="Fin de la cosecha de tabaco 2026"
        ayuda="De 10 a 300 letras."
        :error="errores.descripcionDelHecho"
      />
      <CampoTexto
        v-model="relacion.fechaDeFinEstimada"
        :etiqueta="relacion.modalidadDelPlazo === 'hecho' ? 'Fecha estimada de fin' : 'Fecha de fin'"
        tipo="date"
        requerido
        :error="errores.fechaDeFinEstimada"
      />
    </template>

    <CampoInterruptor
      v-model="relacion.contratoEscrito"
      etiqueta="Contrato escrito"
      descripcion="Sin contrato escrito el contrato es verbal: solo vale para labor agrícola, ganadera o doméstica."
    />
    <CampoTexto
      v-if="relacion.contratoEscrito"
      v-model="relacion.fechaDeCelebracion"
      etiqueta="Fecha en que se firmó"
      tipo="date"
      requerido
      ayuda="Desde esa fecha corren 15 días para enviarlo a la Dirección General de Trabajo."
      :error="errores.fechaDeCelebracion"
    />
    <CampoTexto
      v-else
      v-model="relacion.constanciaVerbalEntregadaEn"
      etiqueta="Fecha en que se entregó la constancia"
      tipo="date"
      ayuda="La ley pide entregar una constancia del contrato verbal (CT art. 27). Puede anotarla después."
      :error="errores.constanciaVerbalEntregadaEn"
    />
    <CampoTexto
      v-model="relacion.observaciones"
      etiqueta="Observaciones"
      multilinea
      contar
      :longitud-maxima="300"
      :error="errores.observaciones"
    />
  </div>
</template>
