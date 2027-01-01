<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeAprobacion, MotivosPedidos } from '../../composables/planillas/edicion-de-planilla';
import type { FichaDeAprobacion } from '../../servicios/planillas.api';

/** Los motivos que esta planilla pide para aprobarse, cada uno con lo que queda anotado. */
defineProps<{ pedidos: MotivosPedidos; errores: Record<string, string>; cambios: FichaDeAprobacion | null }>();
const edicion = defineModel<EdicionDeAprobacion>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-if="pedidos.asuetoPorVenir"
      v-model="edicion.motivoAsuetoPorVenir"
      etiqueta="Por qué paga un asueto que todavía no llega"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoAsuetoPorVenir"
      ayuda="Mínimo 10 letras. Queda anotado a su nombre con las fechas y las personas."
    />
    <CampoTexto
      v-if="pedidos.comision"
      v-model="edicion.motivoComision"
      etiqueta="Por qué aprueba con comisiones por confirmar"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoComision"
      ayuda="Mínimo 10 letras. Falta historia para su promedio o el asueto se repartió entre pocos días anotados. Mire los avisos del recibo; si completa los datos, vuelva a calcular."
    />
    <CampoTexto
      v-if="pedidos.datosIncompletos"
      v-model="edicion.motivoDatosIncompletos"
      etiqueta="Por qué aprueba con datos incompletos"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoDatosIncompletos"
      ayuda="Mínimo 10 letras. Diga qué falta y cómo lo va a completar; lo que resulte de más se paga en otra planilla. Queda anotado a su nombre con la lista."
    />
    <CampoTexto
      v-if="pedidos.prestacionDeMas"
      v-model="edicion.motivoPrestacionDeMas"
      etiqueta="Por qué paga más aguinaldo o Bono 14 de lo que corresponde"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoPrestacionDeMas"
      ayuda="Mínimo 10 letras. Diga de dónde sale la diferencia: un pacto, un contrato o una liberalidad. Queda anotado a su nombre con la lista y las cifras."
    />
    <CampoTexto
      v-if="pedidos.sinIgss"
      v-model="edicion.motivoSinIgss"
      etiqueta="Por qué aprueba con personas sin IGSS"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoSinIgss"
      ayuda="Mínimo 10 letras. Diga quién consigue el DPI y para cuándo. Que sea temporal o de cosecha no es motivo. Queda anotado a su nombre con la lista. No libera a la empresa de afiliarlas."
    />
    <CampoTexto
      v-if="pedidos.diasSinAnotar"
      v-model="edicion.motivoDiasSinAnotar"
      etiqueta="Por qué aprueba con días sin anotar"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoDiasSinAnotar"
      ayuda="Mínimo 10 letras. Queda anotado a su nombre con la lista de personas y días. No libera de pagar un día trabajado."
    />
    <CampoTexto
      v-if="pedidos.jornadasSinRepartir"
      v-model="edicion.motivoJornadasSinRepartir"
      etiqueta="Por qué aprueba con jornadas sin repartir"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoJornadasSinRepartir"
      ayuda="Mínimo 10 letras. Queda anotado a su nombre con la lista de jornadas."
    />
    <CampoTexto
      v-if="pedidos.bajoMinimo"
      v-model="edicion.motivoBajoMinimo"
      etiqueta="Por qué hay recibos bajo el mínimo, sin comparar o con días sin completar"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoBajoMinimo"
      :ayuda="`${cambios?.recibosBajoElMinimo ?? 0} recibo(s) quedan debajo del mínimo de ley o del jornal pactado, o no se pudieron comparar. Mínimo 10 letras. No escriba cifras: el motivo se ve en los reportes.`"
    />
    <CampoTexto
      v-if="pedidos.sinDocumento"
      v-model="edicion.motivoSinDocumento"
      etiqueta="Por qué hay personas sin DPI pasado el plazo"
      multilinea
      requerido
      :longitud-maxima="300"
      :error="errores.motivoSinDocumento"
      :ayuda="`${cambios?.recibosSinDocumentoExcedido ?? 0} recibo(s) son de personas con más días sin DPI de los permitidos. Mínimo 10 letras.`"
    />
  </div>
</template>
