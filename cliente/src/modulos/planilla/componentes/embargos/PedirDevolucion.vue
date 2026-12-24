<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { devolucionPedida } from '../../composables/embargos/avisos-de-la-orden';
import { tituloDeResolucion } from '../../composables/embargos/edicion-de-resolucion';
import type { usarDevolucion } from '../../composables/embargos/usar-devolucion';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';

/** Pedir la devolución de lo retenido, cuando una resolución la ordena y el servidor dice que queda algo. */
const props = defineProps<{ resumen: ResumenDeResoluciones; devolucion: ReturnType<typeof usarDevolucion> }>();
const { edicion, errores, enviando } = props.devolucion;

const opciones = computed(() =>
  props.resumen.resoluciones
    .filter(({ sirveParaDevolver }) => sirveParaDevolver)
    .map((r) => ({ valor: r.id, texto: tituloDeResolucion(r) }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
const hay = computed(() => Number(props.resumen.porSolicitar) > 0);
// Lo pedido ya se dice arriba de la ventana.
const pedida = computed(() => devolucionPedida(props.resumen));
</script>

<template>
  <section v-if="opciones.length && !pedida" class="space-y-3 border-t border-tierra-200 pt-3 dark:border-tierra-700">
    <h3 class="text-sm font-semibold">Devolver lo retenido</h3>
    <p v-if="!hay" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Hoy no queda nada por pedir: ya se autorizó, ya se devolvió, o hay otra orden que puede alcanzar ese dinero.
    </p>
    <form v-else class="space-y-3" @submit.prevent="props.devolucion.solicitar">
      <CampoSelector
        v-model="edicion.resolucionId"
        etiqueta="Resolución que ordena devolver"
        requerido
        texto-vacio="Elija la resolución"
        :opciones="opciones"
        :error="errores.resolucionId"
      />
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto a devolver"
        requerido
        modo-de-entrada="decimal"
        :ayuda="`Hasta ${formatearMonto(resumen.porSolicitar)}.`"
        :error="errores.monto"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <div class="flex justify-end">
        <BotonBase tipo="submit" :cargando="enviando">Pedir la devolución</BotonBase>
      </div>
    </form>
  </section>
</template>
