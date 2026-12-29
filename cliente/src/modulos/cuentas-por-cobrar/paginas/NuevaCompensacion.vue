<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeftRight } from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import CamposDelAcuerdo from '../componentes/compensaciones/CamposDelAcuerdo.vue';
import ConfirmacionesDeCompensacion from '../componentes/compensaciones/ConfirmacionesDeCompensacion.vue';
import LadoPorCompensar from '../componentes/compensaciones/LadoPorCompensar.vue';
import ResumenDeCompensacion from '../componentes/compensaciones/ResumenDeCompensacion.vue';
import { renglonesDelLado } from '../composables/compensaciones/edicion-de-compensacion';
import { usarNuevaCompensacion } from '../composables/compensaciones/usar-nueva-compensacion';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from '../textos-de-compensaciones';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';

/** Compensar lo que un cliente le debe con lo que se le debe a él como proveedor. */
const consulta = useRoute().query.clienteId;
const clienteId = typeof consulta === 'string' ? consulta : '';
const pantalla = usarNuevaCompensacion(() => clienteId);
const { propuesta, edicion, errores, preguntas, enviando, resumen, cargando } = pantalla;
const volver = {
  texto: 'Estado de cuenta',
  ruta: { name: 'cuentas-por-cobrar.estado-de-cuenta', params: { clienteId } },
};
const titulo = computed(() => (propuesta.value ? `${TEXTOS.nueva}: ${propuesta.value.nombre}` : TEXTOS.nueva));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="titulo" :descripcion="TEXTOS.descripcionDeLaNueva" :volver="volver" />
    <form v-if="propuesta && resumen" class="space-y-4" novalidate @submit.prevent="pantalla.guardar">
      <div class="grid gap-4 lg:grid-cols-2">
        <LadoPorCompensar
          v-model="edicion.porCobrar"
          lado="porCobrar"
          titulo="Le debe a usted"
          :renglones="renglonesDelLado(propuesta, 'porCobrar')"
          :total="centavosATexto(resumen.meDeben)"
          :errores="errores"
        />
        <LadoPorCompensar
          v-model="edicion.porPagar"
          lado="porPagar"
          titulo="Usted le debe"
          :renglones="renglonesDelLado(propuesta, 'porPagar')"
          :total="centavosATexto(resumen.lesDebo)"
          :errores="errores"
        />
      </div>
      <CamposDelAcuerdo v-model="edicion" :errores="errores" />
      <ConfirmacionesDeCompensacion v-model="edicion" :preguntas="preguntas" />
      <ResumenDeCompensacion
        :resumen="resumen"
        :nombre="propuesta.nombre"
        :enviando="enviando"
        :error="errores.porPagar"
        @igualar="pantalla.emparejar"
      />
    </form>
    <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else
      :icono="ArrowLeftRight"
      titulo="No se puede compensar con esta persona"
      descripcion="Debe ser a la vez cliente y proveedor, y haber algo pendiente de los dos lados. Revise su estado de cuenta."
    />
  </div>
</template>
