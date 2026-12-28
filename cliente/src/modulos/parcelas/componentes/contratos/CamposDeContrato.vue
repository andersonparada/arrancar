<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, textoSinOpciones } from '@/modulos/core/utilidades/edicion';
import { llevaRenta, type EdicionDeContrato } from '../../composables/contratos/edicion-de-contrato';
import { AVISO_DE_EDICION } from '../../composables/contratos/mensajes-de-contrato';
import { OPCIONES_DE_CLASE, OPCIONES_DE_LADO } from '../../composables/contratos/opciones-de-contrato';
import {
  AYUDA_DE_DIVISIONES,
  hayDivisiones,
  parcelasParaElegir,
} from '../../composables/contratos/parcelas-del-contrato';
import type { ReferenciasDeContrato } from '../../composables/contratos/usar-referencias-de-contrato';
import type { ParcelaDeContrato } from '../../servicios/contratos.api';
import CamposDeRenta from './CamposDeRenta.vue';
import CamposDelDocumentoDeContrato from './CamposDelDocumentoDeContrato.vue';
import EditorDeParcelasDelContrato from './EditorDeParcelasDelContrato.vue';

/**
 * Los campos del contrato; los usan el alta y la edición. Al editar, la localidad, la clase y el lado quedan fijos. Un
 * contrato otorgado ofrece abrir el uso «cedida a terceros» en sus parcelas.
 */
const props = defineProps<{
  errores: Record<string, string>;
  referencias: ReferenciasDeContrato;
  /** Las parcelas que el contrato ya cubre (al editar), por si alguna se inactivó. */
  cubiertas: ParcelaDeContrato[];
}>();
const edicion = defineModel<EdicionDeContrato>({ required: true });
const esNuevo = computed(() => edicion.value.id === null);
const parcelas = computed(() => parcelasParaElegir(props.referencias.parcelas, props.cubiertas));
/** Sin nadie que elegir, el selector dice dónde registrarlo. */
const avisoSinContrapartes = computed(() => {
  const { cargandoParcelas, contrapartes } = props.referencias;
  return textoSinOpciones(cargandoParcelas, contrapartes.length, 'Regístrelo antes en Clientes o Proveedores');
});
/** Un contrato otorgado no baja a las divisiones: la ayuda es solo para la tierra que se recibe. */
const ayudaDeDivisiones = computed(() =>
  edicion.value.lado === 'recibido' && hayDivisiones(props.referencias.parcelas) ? AYUDA_DE_DIVISIONES : undefined,
);
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-4" aria-labelledby="contrato-partes">
      <h2 id="contrato-partes" class="text-base font-semibold">Qué contrato es</h2>
      <p v-if="!esNuevo" class="text-xs text-tierra-500">{{ AVISO_DE_EDICION }}</p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoSelector
          v-model="edicion.localidadId"
          etiqueta="Localidad"
          :opciones="referencias.localidades"
          :deshabilitado="!esNuevo"
          requerido
          :error="errores.localidadId"
        />
        <CampoSelector
          v-model="edicion.clase"
          etiqueta="Clase"
          :opciones="opcionesDeLista(OPCIONES_DE_CLASE, false)"
          :deshabilitado="!esNuevo"
          requerido
          :error="errores.clase"
        />
        <CampoSelector
          v-model="edicion.lado"
          etiqueta="Lado"
          :opciones="opcionesDeLista(OPCIONES_DE_LADO, false)"
          :deshabilitado="!esNuevo"
          requerido
          :error="errores.lado"
        />
      </div>
      <CampoSelector
        v-model="edicion.contraparteId"
        :etiqueta="edicion.lado === 'recibido' ? 'Con quién (dueño de la tierra)' : 'Con quién (quien la recibe)'"
        :opciones="referencias.contrapartes"
        :texto-vacio="avisoSinContrapartes"
        requerido
        :error="errores.contraparteId"
      />
      <CampoInterruptor
        v-if="esNuevo && edicion.lado === 'otorgado'"
        v-model="edicion.abrirUsoCedido"
        etiqueta="Marcar las parcelas como «cedidas a terceros» desde el inicio"
        descripcion="Así queda claro que no se programa nada allí. Se cierra solo al terminar el contrato."
      />
    </section>

    <section class="space-y-4" aria-labelledby="contrato-vigencia">
      <h2 id="contrato-vigencia" class="text-base font-semibold">Vigencia</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fechaDeInicio"
          etiqueta="Desde"
          tipo="date"
          requerido
          :error="errores.fechaDeInicio"
        />
        <CampoTexto
          v-model="edicion.fechaDeFin"
          etiqueta="Hasta (último día)"
          tipo="date"
          ayuda="Vacío si no tiene fin."
          :error="errores.fechaDeFin"
        />
      </div>
      <CampoInterruptor
        v-model="edicion.prorrogaAutomatica"
        etiqueta="Se prorroga automáticamente"
        descripcion="Marque si el contrato sigue solo al llegar su fin, salvo que alguien avise."
      />
    </section>

    <section class="space-y-4" aria-labelledby="contrato-parcelas">
      <h2 id="contrato-parcelas" class="text-base font-semibold">Parcelas</h2>
      <EditorDeParcelasDelContrato
        v-model="edicion.parcelas"
        :parcelas="parcelas"
        :cargando="referencias.cargandoParcelas"
        :hay-localidad="Boolean(edicion.localidadId)"
        :error="errores.parcelas"
        :errores="errores"
        :ayuda="ayudaDeDivisiones"
      />
    </section>

    <section v-if="llevaRenta(edicion.clase)" class="space-y-4" aria-labelledby="contrato-renta">
      <h2 id="contrato-renta" class="text-base font-semibold">Renta</h2>
      <CamposDeRenta v-model="edicion" :errores="errores" :referencias="referencias" />
    </section>

    <section class="space-y-4" aria-labelledby="contrato-papel">
      <h2 id="contrato-papel" class="text-base font-semibold">Documento e inscripción</h2>
      <CamposDelDocumentoDeContrato v-model="edicion" :errores="errores" />
    </section>

    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones"
      multilinea
      :longitud-maxima="500"
      :error="errores.observaciones"
    />
  </div>
</template>
