<script setup lang="ts">
import { useRouter } from 'vue-router';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AvisosDelDteDeLaSat from '../componentes/registro/AvisosDelDteDeLaSat.vue';
import BarraDeRegistro from '../componentes/registro/BarraDeRegistro.vue';
import CamposDeLaFel from '../componentes/registro/CamposDeLaFel.vue';
import CamposDelEncabezado from '../componentes/registro/CamposDelEncabezado.vue';
import EditorDeLineas from '../componentes/registro/EditorDeLineas.vue';
import MasDatosDelDocumento from '../componentes/registro/MasDatosDelDocumento.vue';
import MonedaDelDocumento from '../componentes/registro/MonedaDelDocumento.vue';
import ProblemaDelRegistro from '../componentes/registro/ProblemaDelRegistro.vue';
import SoloConDestinos from '../componentes/registro/SoloConDestinos.vue';
import VistaPreviaDelDocumento from '../componentes/registro/VistaPreviaDelDocumento.vue';
import { usarRegistroDeDocumento } from '../composables/documentos/usar-registro-de-documento';
import { tituloDelRegistro } from '../composables/documentos/tipos-de-documento-sat';
import { usarEncabezadoDeOrigen } from '../composables/documentos/usar-encabezado-de-origen';
import { usarProblemaALaVista } from '../composables/documentos/usar-problema-a-la-vista';

/** Registrar una factura, nota de crédito o recibo, con la vista previa del cálculo en vivo. */
const router = useRouter();
const registro = usarRegistroDeDocumento();
const { edicion, catalogos, previa, propuestas, precarga } = registro;
const encabezado = usarEncabezadoDeOrigen(precarga.volver);
const zonaDelProblema = usarProblemaALaVista(registro.problema);
/** Enter en un campo de texto no registra: se registra con el botón, así un Enter de más no guarda a medias. */
function alPresionarEnter(evento: KeyboardEvent): void {
  if (evento.target instanceof HTMLInputElement) evento.preventDefault();
}
</script>

<template>
  <SoloConDestinos :titulo="tituloDelRegistro(edicion.tipoDte)" :volver="encabezado.volver">
    <form
      class="pb-2"
      novalidate
      @submit.prevent="registro.registrar"
      @focusout="previa.calcularYa"
      @keydown.enter="alPresionarEnter"
    >
      <EncabezadoPagina :titulo="tituloDelRegistro(edicion.tipoDte)" v-bind="encabezado" />

      <AvisosDelDteDeLaSat
        v-if="precarga.dteId"
        :cargando="precarga.cargando.value"
        :avisos="precarga.avisosDeLaFila.value"
        :pendientes="precarga.pendientes.value"
      />
      <div v-if="registro.problema.value" ref="zonaDelProblema" class="mb-4">
        <ProblemaDelRegistro
          v-model="edicion.respuestasFiscales"
          :problema="registro.problema.value"
          :confirmado="edicion.confirmarCambioDeRegimen"
          @confirmar-regimen="edicion.confirmarCambioDeRegimen = true"
          @usar-periodo="edicion.periodo = $event"
        />
      </div>

      <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start">
        <div class="min-w-0 space-y-4">
          <TarjetaBase>
            <h2 class="mb-4 font-semibold">Datos del documento</h2>
            <CamposDelEncabezado
              v-model="edicion"
              :proveedores="catalogos.proveedores.value"
              :destinos="catalogos.destinos.value"
              :facturas="registro.documentos.value"
              :sugerencias="registro.sugerencias.value"
              :conceptos="catalogos.conceptos.value"
              :periodo-propuesto="propuestas.periodo.value"
              :fecha-propuesta="
                propuestas.fechaDeRecepcion.value ? formatearFecha(propuestas.fechaDeRecepcion.value) : null
              "
              :errores="registro.erroresDelEncabezado.value"
              :destino-fijado="registro.destinoFijado.value"
            />
            <MonedaDelDocumento
              v-model="edicion"
              class="mt-4"
              :facturas="registro.documentos.value"
              :errores="registro.erroresDelEncabezado.value"
              @resuelto="registro.tipoDeCambio.value = $event"
            />
          </TarjetaBase>
          <TarjetaBase>
            <h2 class="mb-4 font-semibold">Factura electrónica (FEL)</h2>
            <CamposDeLaFel
              v-model="edicion"
              :nit-de-la-empresa="catalogos.nitDeLaEmpresa.value"
              :errores="registro.erroresDelEncabezado.value"
            />
          </TarjetaBase>
          <TarjetaBase>
            <h2 class="mb-4 font-semibold">Líneas</h2>
            <EditorDeLineas
              v-model="edicion.lineas"
              :conceptos="catalogos.conceptos.value"
              :combustibles="catalogos.combustibles.value"
              :errores="registro.erroresDeLineas.value"
              :tipo-dte="edicion.tipoDte"
              :moneda="edicion.moneda"
            />
          </TarjetaBase>
          <MasDatosDelDocumento v-model="edicion" :errores="registro.erroresDelEncabezado.value" />
        </div>

        <div class="min-w-0 xl:sticky xl:top-4">
          <VistaPreviaDelDocumento
            v-model="edicion.ajustes"
            :respuesta="previa.respuesta.value"
            :calculando="previa.calculando.value"
            :desactualizada="previa.desactualizada.value"
            :con-problema="previa.problema.value !== null || Object.keys(previa.errores.value).length > 0"
          />
        </div>
      </div>

      <BarraDeRegistro
        :neto="previa.respuesta.value?.documento.netoAPagar ?? null"
        :pendientes="registro.pendientes.value"
        :enviando="registro.enviando.value"
        :puede-registrar="registro.puedeRegistrar.value"
        @cancelar="router.back()"
      />
    </form>
  </SoloConDestinos>
</template>
