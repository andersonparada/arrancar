<script setup lang="ts">
import { Info, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionPorNit } from '../../composables/bandeja/datos-de-clientes-nuevos';
import type { ResumenDeLaSeleccion } from '../../composables/bandeja/datos-de-la-bandeja';
import { textoDeLasTandas } from '../../composables/bandeja/registrar-por-tandas';
import type { ResultadoDelRegistro } from '../../composables/bandeja/usar-registro-de-filas';
import ResultadosDelRegistro from './ResultadosDelRegistro.vue';
import TarjetaDeClienteNuevo from './TarjetaDeClienteNuevo.vue';

/**
 * El resumen de lo que se va a registrar antes de hacerlo: cuántos documentos, por cuánto, qué clientes se crearán y
 * qué se deja fuera. Al terminar muestra el resultado fila por fila.
 */
const props = defineProps<{
  abierta: boolean;
  resumen: ResumenDeLaSeleccion;
  /** Cuántas de las marcadas no caben en esta ventana. */
  sinIncluir: number;
  /** Cuántas de las marcadas se dejan fuera porque su cliente nuevo no lo puede crear este usuario. */
  sinPermisoDeClientes: number;
  titulos: ReadonlyMap<string, string>;
  mostrarProblemas: boolean;
  avance: string | null;
  enviando: boolean;
  resultado: ResultadoDelRegistro | null;
}>();
const clientes = defineModel<EdicionPorNit>({ required: true });
const emit = defineEmits<{ cerrar: []; registrar: []; contestar: [id: string] }>();
const tandas = () => textoDeLasTandas(props.resumen.cantidad);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Registrar ventas desde la SAT" ancha @cerrar="emit('cerrar')">
    <ResultadosDelRegistro
      v-if="resultado"
      :titulos="titulos"
      :registradas="resultado.registradas"
      :por-contestar="resultado.porContestar"
      :con-error="resultado.conError"
      :corte="resultado.corte"
      @contestar="(id) => emit('contestar', id)"
    />
    <div v-else class="space-y-4 text-sm">
      <p v-if="resumen.cantidad === 0" class="flex gap-2 text-amber-800 dark:text-amber-300" role="status">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Ninguno de los marcados se puede registrar todavía.
      </p>
      <template v-else>
        <p class="text-base" aria-live="polite">
          Se registrarán <strong>{{ resumen.cantidad }}</strong>
          {{ resumen.cantidad === 1 ? 'documento' : 'documentos' }} por
          <strong class="tabular-nums">{{ formatearMonto(resumen.total) }}</strong> (IVA
          <span class="tabular-nums">{{ formatearMonto(resumen.iva) }}</span
          >).
        </p>
        <p class="flex gap-2 text-tierra-600 dark:text-tierra-300">
          <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Cada documento entra al libro de ventas con una sola línea (el total del DTE) y los datos que completó o que
            el sistema propone. Después puede abrirlo y partir la línea. Una nota de crédito resta del total.
          </span>
        </p>
      </template>
      <p v-if="resumen.conFaltantes" class="flex gap-2 text-amber-800 dark:text-amber-300" role="status">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          A {{ resumen.conFaltantes }} le{{ resumen.conFaltantes === 1 ? '' : 's' }} falta algo (se ve en su tarjeta).
          Puede seguir: las que no se puedan registrar quedan pendientes con el motivo.
        </span>
      </p>
      <p v-if="resumen.anuladasEnLaSat" class="text-tierra-600 dark:text-tierra-300">
        {{ resumen.anuladasEnLaSat }} anulado{{ resumen.anuladasEnLaSat === 1 ? '' : 's' }} en la SAT no se
        {{ resumen.anuladasEnLaSat === 1 ? 'registra' : 'registran' }}.
      </p>
      <p v-if="sinPermisoDeClientes" class="flex gap-2 text-amber-800 dark:text-amber-300" role="status">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          {{ sinPermisoDeClientes }} no se {{ sinPermisoDeClientes === 1 ? 'incluye' : 'incluyen' }}: su cliente es
          nuevo y usted no puede crear clientes. Pida que lo creen en Clientes y vuelva a intentarlo.
        </span>
      </p>
      <p v-if="sinIncluir" class="text-tierra-600 dark:text-tierra-300">
        Esta ventana registra hasta 500 a la vez: los otros {{ sinIncluir }} siguen marcados para la siguiente.
      </p>
      <section v-if="Object.keys(clientes).length" aria-labelledby="clientes-nuevos" class="space-y-3">
        <h3 id="clientes-nuevos" class="font-medium">
          Clientes nuevos que se crearán ({{ Object.keys(clientes).length }})
        </h3>
        <TarjetaDeClienteNuevo
          v-for="nit in Object.keys(clientes)"
          :key="nit"
          v-model="clientes[nit]!"
          :mostrar-problemas="mostrarProblemas"
        />
      </section>
      <p v-if="avance" class="text-tierra-600 dark:text-tierra-300" role="status">{{ avance }}</p>
      <p v-else-if="tandas()" class="text-tierra-500 dark:text-tierra-300">{{ tandas() }}</p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="emit('cerrar')">
        {{ resultado ? 'Listo' : 'Cancelar' }}
      </BotonBase>
      <BotonBase
        v-if="!resultado"
        :deshabilitado="resumen.cantidad === 0"
        :cargando="enviando"
        @click="emit('registrar')"
      >
        Registrar {{ resumen.cantidad }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
