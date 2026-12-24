<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { irALaPrimeraCasillaMala } from '../../composables/dia/ir-a-la-casilla';
import type { usarPantallaDelDia } from '../../composables/dia/usar-pantalla-del-dia';
import AgregarAlDia from './AgregarAlDia.vue';
import AsistenciaDelDia from './AsistenciaDelDia.vue';
import BarraDeGuardar from './BarraDeGuardar.vue';
import LaboresDelDia from './LaboresDelDia.vue';
import PersonasNuevasDelDia from './PersonasNuevasDelDia.vue';

/**
 * En celular, primero la gente y luego las labores; en escritorio, lado a lado para pasar el cuaderno. Sin formulario a
 * propósito: con una sola casilla de texto, «Buscar» o Intro en el teclado lo enviaría y guardaría el día.
 */
const props = defineProps<{ pantalla: ReturnType<typeof usarPantallaDelDia> }>();
const { dia, formas, altas, envio, borrador, barra, pantalla: datos, puedeVerLabores } = props.pantalla;
const { guardado, comparacion } = props.pantalla;

const raiz = ref<HTMLElement | null>(null);
// Se espera a que termine de guardar: mientras tanto el contenido está `inert` y no toma el foco.
watch(
  () => envio.guardando.value,
  async (guardando) => {
    if (guardando || !envio.rechazos.value.length) return;
    await nextTick();
    irALaPrimeraCasillaMala(raiz.value);
  },
);
</script>

<template>
  <div ref="raiz" class="space-y-4">
    <p v-if="datos!.omitidas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Ya no están contratados ese día: {{ datos!.omitidas.join(', ') }}.
    </p>
    <div class="grid items-start gap-6 lg:grid-cols-2" :inert="envio.guardando.value">
      <div class="space-y-3">
        <AsistenciaDelDia v-model="dia" :formas="formas" />
        <template v-if="!dia.nadieTrabajo">
          <PersonasNuevasDelDia
            v-model="dia"
            :datos="altas.datos.value"
            :fecha="datos!.fecha"
            :errores="envio.erroresDeAltas.value"
            :departamentos="altas.geografia.departamentos.value"
            :municipios-de="altas.geografia.municipiosDe"
          />
          <AgregarAlDia
            v-model="altas.buscar.value"
            :halladas="altas.halladas.value"
            :fuera="altas.fuera.value"
            :datos="altas.datos.value"
            :cuadrilla-id="datos!.cuadrilla.id"
            :puede-dar-de-alta="altas.puedeDarDeAlta"
            @agregar="altas.agregar"
            @alta="altas.darDeAlta"
            @recargar="altas.recargar"
          />
        </template>
      </div>
      <LaboresDelDia
        v-if="!dia.nadieTrabajo && edicion.presentes(dia).length"
        v-model="dia"
        :formas="formas"
        :lista="datos!.formas"
        :siembras="datos!.siembras ?? []"
        :puede-configurar="puedeVerLabores"
        @cerrada="borrador.guardarAhora"
      />
    </div>
    <BarraDeGuardar
      v-model:motivo="envio.motivo.value"
      :texto="barra"
      :fecha="datos!.fecha"
      :impide="envio.impide.value"
      :enviando="envio.guardando.value"
      :rechazos="envio.rechazos.value"
      :sin-borrador="borrador.sinGuardar.value"
      :fallo="envio.fallo.value"
      :correccion="!!guardado"
      :pide-motivo="envio.pideMotivo.value"
      @guardar="envio.guardar"
      @comparar="comparacion.comparar"
    />
  </div>
</template>
