<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  CAUSAS_DE_ANULACION,
  ANTES_DEL_ERROR_DE_REGISTRO,
  AYUDA_DEL_ERROR_DE_REGISTRO,
  TEXTOS_DE_CIERRE,
  pideCausa,
  preguntaDelDinero,
  preguntaPorLaCaja,
  ayudaDelCierre,
  eligeResolucion,
  preguntaPorLaPension,
  AVISO_DE_LA_PENSION,
  type EdicionDeCierre,
} from '../../composables/descuentos/cierre-de-descuento';
import type { TratamientosDeCondonacion } from '../../composables/descuentos/condonacion-de-descuento';
import { resumenDelCierre } from '../../composables/descuentos/resumen-del-cierre';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import CamposDeAnulacionPorError from './CamposDeAnulacionPorError.vue';
import ElegirResolucion from '../embargos/ElegirResolucion.vue';

/** Terminar o anular un descuento: dice qué va a pasar (también con el saldo) y pide el motivo. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  tratamientos: TratamientosDeCondonacion;
  opcionesDePersonas: OpcionDeRegistro[];
  /** Puede registrar y entregar el anticipo correcto. */
  puedeEntregar: boolean;
  /** Puede anotar lo que comunicó el juzgado. */
  puedeRegistrarResolucion: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; resoluciones: [] }>();
const edicion = defineModel<EdicionDeCierre>({ required: true });

const sesion = usarSesion();
const puedeSacar = sesion.puede('cuentas-por-cobrar.salidas-de-valores.crear');
const textos = computed(() => TEXTOS_DE_CIERRE[edicion.value.accion]);
const ayuda = computed(() => {
  const { accion, descuento, porErrorDeRegistro } = edicion.value;
  return ayudaDelCierre(accion, descuento?.clase ?? null, porErrorDeRegistro);
});
const conContabilidad = sesion.moduloActivo('contabilidad');
const resumen = computed(() =>
  edicion.value.descuento
    ? resumenDelCierre(edicion.value.descuento, edicion.value.accion, {
        tratamientos: props.tratamientos,
        causa: edicion.value.causa,
        porError: edicion.value.porError,
        porErrorDeRegistro: edicion.value.porErrorDeRegistro,
        persona: edicion.value.persona,
        bancosActivo: edicion.value.bancosActivo,
        delDineroGuardado: edicion.value.delDineroGuardado,
        procedencia: edicion.value.procedencia,
        conContabilidad,
      })
    : [],
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form id="form-cierre-descuento" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="edicion.descuento" class="text-sm font-semibold">
        {{ NOMBRES_DE_CLASE[edicion.descuento.clase] }}<span v-if="edicion.persona"> de {{ edicion.persona }}</span>
      </p>
      <fieldset v-if="pideCausa(edicion)" class="space-y-1">
        <legend class="text-sm font-semibold">¿Por qué se anula?</legend>
        <label v-for="causa in CAUSAS_DE_ANULACION" :key="causa.valor" class="flex min-h-11 items-center gap-2 text-sm">
          <input v-model="edicion.causa" type="radio" name="causa-de-anulacion" :value="causa.valor" class="size-4" />
          {{ causa.texto }}
        </label>
        <p v-if="errores.causa" class="text-sm text-red-600" role="alert">{{ errores.causa }}</p>
      </fieldset>
      <CamposDeAnulacionPorError
        v-if="preguntaPorLaCaja(edicion)"
        v-model="edicion.porError"
        :errores="errores"
        :tope-de-la-fecha="edicion.descuento?.diaDeRegistroDeLaEntrega ?? null"
        :opciones-de-personas="opcionesDePersonas.filter((p) => p.valor !== edicion.descuento?.trabajadorId)"
        :puede-entregar="puedeEntregar"
        :pregunta="preguntaDelDinero(edicion)"
        :falta-el-permiso="edicion.delDineroGuardado && !puedeSacar"
      />
      <div v-if="eligeResolucion(edicion)" class="space-y-1">
        <label class="flex min-h-11 items-center gap-2 text-sm">
          <input v-model="edicion.porErrorDeRegistro" type="checkbox" class="size-4" />
          La orden está mal registrada (error de registro)
        </label>
        <template v-if="edicion.porErrorDeRegistro">
          <p class="text-sm">{{ AYUDA_DEL_ERROR_DE_REGISTRO }}</p>
          <p class="text-sm">{{ ANTES_DEL_ERROR_DE_REGISTRO }}</p>
          <template v-if="preguntaPorLaPension(edicion)">
            <p class="text-sm" role="alert">{{ AVISO_DE_LA_PENSION }}</p>
            <label class="flex min-h-11 items-center gap-2 text-sm">
              <input v-model="edicion.noEraPension" type="checkbox" class="size-4" />
              No es una pensión anotada como embargo común
            </label>
            <p v-if="errores.noEraPension" class="text-sm text-red-600" role="alert">{{ errores.noEraPension }}</p>
          </template>
        </template>
      </div>
      <ElegirResolucion
        v-if="eligeResolucion(edicion) && !edicion.porErrorDeRegistro"
        v-model="edicion.resolucionId"
        :resoluciones="edicion.resoluciones"
        :error="errores.resolucionId"
        :puede-registrar="puedeRegistrarResolucion"
        :descuento-id="edicion.descuento!.id"
        @registrar="emit('resoluciones')"
      />
      <ul class="list-disc space-y-1 pl-5 text-sm text-tierra-700 dark:text-tierra-200">
        <li v-for="linea in resumen" :key="linea">{{ linea }}</li>
      </ul>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :ayuda="`${ayuda} Mínimo 10 letras; queda en la auditoría.`"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cierre-descuento" variante="peligro" :cargando="enviando">{{
        textos.boton
      }}</BotonBase>
    </template>
  </VentanaModal>
</template>
