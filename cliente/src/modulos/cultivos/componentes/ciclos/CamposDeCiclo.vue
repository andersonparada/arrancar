<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  AYUDA_DE_CLASE_DE_CICLO,
  OPCIONES_DE_CLASE_DE_CICLO,
  clasesQueSeOfrecen,
  llevaPlantacion,
  type EdicionDeCiclo,
} from '../../composables/ciclos/edicion-de-ciclo';
import type { ModoDelDestino } from '../../composables/ciclos/campo-de-destino';
import type { AjustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';
import type { ClaseDeCiclo } from '../../servicios/ciclos.api';
import type { ParcelaParaSembrar } from '../../servicios/referencias-de-siembra.api';
import ParcelasSembradas from '../siembra/ParcelasSembradas.vue';
import CampoDeDestinoDelCiclo from './CampoDeDestinoDelCiclo.vue';

/**
 * Los campos del ciclo; los usan el alta y la edición, así se ven igual. Al registrar se eligen la localidad, la clase,
 * el cultivo y la plantación; al editar esos quedan fijos (de ellos cuelgan sus costos) y se cambia lo demás.
 */
const props = defineProps<{
  errores: Record<string, string>;
  opciones: Record<
    'localidades' | 'cultivos' | 'variedades' | 'destinos' | 'plantaciones' | 'principales',
    OpcionDeRegistro[]
  >;
  nombres: { localidad: string; cultivo: string };
  parcelas: ParcelaParaSembrar[];
  ajustes: AjustesDeSuperficie;
  mostrar: (metrosCuadrados: string | null) => string;
  modoDestino: ModoDelDestino;
  /** Hay una plantación en producción del cultivo en la localidad: solo entonces se ofrece «Campaña». */
  conCampana: boolean;
  /** Las del cultivo elegido, según el servidor; nulo mientras no se elija. */
  clasesAdmitidas: ClaseDeCiclo[] | null;
}>();
const edicion = defineModel<EdicionDeCiclo>({ required: true });

const clases = computed(() => clasesQueSeOfrecen(props.conCampana, edicion.value.clase, props.clasesAdmitidas));
const ayudaDeClase = computed(() => AYUDA_DE_CLASE_DE_CICLO[edicion.value.clase ?? 'sinElegir']);
</script>

<template>
  <div class="space-y-6">
    <section class="space-y-4" aria-labelledby="ciclo-identidad">
      <h2 id="ciclo-identidad" class="text-base font-semibold">El ciclo</h2>
      <template v-if="edicion.id">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoTexto :model-value="edicion.codigo" etiqueta="Código" solo-lectura />
          <CampoTexto :model-value="nombres.localidad" etiqueta="Localidad" solo-lectura />
          <CampoTexto
            :model-value="OPCIONES_DE_CLASE_DE_CICLO[edicion.clase ?? 'anual']"
            etiqueta="Clase"
            solo-lectura
          />
          <CampoTexto :model-value="nombres.cultivo" etiqueta="Cultivo" solo-lectura />
        </div>
        <p class="text-xs text-tierra-500">
          El código, la localidad, la clase, el cultivo y la plantación no se cambian: de ahí cuelgan sus costos.
        </p>
      </template>
      <template v-else>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CampoSelector
            v-model="edicion.localidadId"
            etiqueta="Localidad"
            :opciones="opciones.localidades"
            requerido
            :error="errores.localidadId"
          />
          <CampoSelector
            v-model="edicion.cultivoId"
            etiqueta="Cultivo"
            :opciones="opciones.cultivos"
            requerido
            :error="errores.cultivoId"
          />
          <CampoSelector
            v-model="edicion.clase"
            etiqueta="Clase de ciclo"
            :opciones="clases"
            requerido
            :error="errores.clase"
          />
          <CampoTexto
            v-model="edicion.codigo"
            etiqueta="Código"
            requerido
            sin-correccion
            :longitud-maxima="20"
            ayuda="Se propone solo y puede cambiarlo. Es el código del lote de la cosecha; no se repite."
            :error="errores.codigo"
          />
        </div>
        <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ ayudaDeClase }}</p>
        <CampoSelector
          v-if="llevaPlantacion(edicion.clase)"
          v-model="edicion.plantacionId"
          etiqueta="Plantación"
          :opciones="opciones.plantaciones"
          :deshabilitado="!edicion.localidadId || !edicion.cultivoId"
          requerido
          :error="errores.plantacionId"
        />
      </template>
      <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :longitud-maxima="120" :error="errores.nombre" />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoSelector
          v-model="edicion.variedadId"
          etiqueta="Variedad"
          :opciones="opciones.variedades"
          :deshabilitado="!edicion.cultivoId"
          :error="errores.variedadId"
        />
        <CampoDeDestinoDelCiclo
          v-model="edicion.destinoId"
          :modo="modoDestino"
          :cultivo-id="edicion.cultivoId"
          :opciones="opciones.destinos"
          :error="errores.destinoId"
        />
      </div>
    </section>

    <section class="space-y-4" aria-labelledby="ciclo-fechas">
      <h2 id="ciclo-fechas" class="text-base font-semibold">Fechas y producción</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoTexto
          v-model="edicion.fechaDeSiembraPlaneada"
          etiqueta="Siembra planeada"
          tipo="date"
          requerido
          :error="errores.fechaDeSiembraPlaneada"
        />
        <CampoTexto
          v-model="edicion.fechaDeCosechaEsperada"
          etiqueta="Cosecha esperada"
          tipo="date"
          :error="errores.fechaDeCosechaEsperada"
        />
        <CampoNumero
          v-model="edicion.produccionEsperada"
          etiqueta="Producción esperada"
          paso="any"
          ayuda="Si la siembra venía de antes, anote solo lo que falta por cosechar. Si no, el total que espera cosechar del producto principal en todo el ciclo, en su unidad base (la de Inventarios), en el estado en que se vende. Después de una pérdida, corríjala con lo que espera cosechar del área que quedó."
          :error="errores.produccionEsperada"
        />
      </div>
      <CampoSelector
        v-model="edicion.asociadoACicloId"
        etiqueta="Asociado a otro ciclo"
        :opciones="opciones.principales"
        :deshabilitado="!edicion.localidadId"
        :error="errores.asociadoACicloId"
      />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Solo para un cultivo distinto, con costos propios, sembrado entre otro (el plátano o la sombra del café). La
        milpa es un solo ciclo.
      </p>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones (opcional)"
        multilinea
        contar
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
    </section>

    <section class="space-y-4" aria-labelledby="ciclo-parcelas">
      <h2 id="ciclo-parcelas" class="text-base font-semibold">Dónde se siembra</h2>
      <ParcelasSembradas
        v-model="edicion.parcelas"
        :parcelas="parcelas"
        :ajustes="ajustes"
        :errores="errores"
        :mostrar="mostrar"
        :con-factor="edicion.asociadoACicloId !== null"
        :sin-localidad="!edicion.localidadId"
      />
    </section>
  </div>
</template>
