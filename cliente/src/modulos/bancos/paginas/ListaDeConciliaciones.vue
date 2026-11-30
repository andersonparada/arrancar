<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import SeccionDeCortes from '../componentes/cortes/SeccionDeCortes.vue';
import TarjetaDeConciliacion from '../componentes/conciliaciones/TarjetaDeConciliacion.vue';
import VentanaDeInicioDeConciliacion from '../componentes/conciliaciones/VentanaDeInicioDeConciliacion.vue';
import { usarEliminacionDeConciliacion } from '../composables/conciliaciones/usar-eliminacion-de-conciliacion';
import { usarInicioDeConciliacion } from '../composables/conciliaciones/usar-inicio-de-conciliacion';
import { usarListaDeConciliaciones } from '../composables/conciliaciones/usar-lista-de-conciliaciones';
import { usarOpcionesDeCuenta } from '../composables/conciliaciones/usar-opciones-de-cuenta';

const { cuentasBancarias, opciones } = usarOpcionesDeCuenta();
const cuentaBancariaId = ref<string | null>(null);
const { conciliaciones, periodoSiguiente, corteSiguiente, cargando, cargar } =
  usarListaDeConciliaciones(cuentaBancariaId);
const cuentaElegida = computed(() => cuentasBancarias.value.find((c) => c.id === cuentaBancariaId.value) ?? null);
const esTarjeta = computed(() => cuentaElegida.value?.tipo === 'tarjeta_de_credito');

const {
  abierta,
  anio,
  mes,
  enviando,
  errores,
  abrir: abrirInicio,
  cerrar: cerrarInicio,
  confirmar: confirmarInicio,
} = usarInicioDeConciliacion(() => cuentaBancariaId.value, cargar);
const {
  conciliacionId: conciliacionAEliminar,
  motivo,
  enviando: eliminando,
  errores: erroresDeEliminar,
  abrir: abrirEliminar,
  cerrar: cerrarEliminar,
  confirmar: confirmarEliminar,
} = usarEliminacionDeConciliacion(cargar);
const ultimaId = computed(() => conciliaciones.value[0]?.id ?? null);
const descripcionDelVacio = computed(() => {
  if (esTarjeta.value) return 'Registre el corte de su estado de cuenta y concílielo desde su tarjeta.';
  return periodoSiguiente.value ? undefined : 'No hay movimientos ni saldo inicial por conciliar.';
});
const textoDeEliminar = computed(() =>
  esTarjeta.value
    ? 'Solo se elimina la última: el corte vuelve a quedar sin conciliar. Esta acción no se puede deshacer.'
    : 'Solo se elimina la última: el mes vuelve a estar abierto. Esta acción no se puede deshacer.',
);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      titulo="Conciliaciones"
      descripcion="Conciliación mensual de cada cuenta (las tarjetas de crédito, por corte) con su estado de cuenta."
    >
      <BotonBase
        v-if="cuentaBancariaId && periodoSiguiente"
        v-permiso="'bancos.conciliaciones.conciliar'"
        @click="abrirInicio(periodoSiguiente)"
      >
        Nueva conciliación
      </BotonBase>
    </EncabezadoPagina>

    <CampoSelector
      v-model="cuentaBancariaId"
      etiqueta="Cuenta bancaria"
      :opciones="opciones"
      class="max-w-sm"
      :ayuda="!cuentasBancarias.length ? 'Todavía no hay cuentas bancarias.' : undefined"
    />

    <SeccionDeCortes v-if="esTarjeta" :cuenta="cuentaElegida" :corte-siguiente="corteSiguiente" @cambio="cargar" />

    <template v-if="cuentaBancariaId">
      <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
      <EstadoVacio
        v-else-if="!conciliaciones.length"
        :icono="Inbox"
        titulo="Esta cuenta todavía no tiene conciliaciones"
        :descripcion="descripcionDelVacio"
      />
      <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <li v-for="registro in conciliaciones" :key="registro.id">
          <TarjetaDeConciliacion
            :registro="registro"
            :es-ultima="registro.id === ultimaId"
            @eliminar="abrirEliminar(registro.id)"
          />
        </li>
      </ul>
    </template>

    <VentanaDeInicioDeConciliacion
      v-model:anio="anio"
      v-model:mes="mes"
      :abierta="abierta"
      :enviando="enviando"
      :errores="errores"
      @cerrar="cerrarInicio"
      @iniciar="confirmarInicio"
    />
    <VentanaDeMotivo
      v-model:motivo="motivo"
      :abierta="!!conciliacionAEliminar"
      titulo="Eliminar conciliación"
      accion="Eliminar"
      :texto="textoDeEliminar"
      :errores="erroresDeEliminar"
      :enviando="eliminando"
      @cerrar="cerrarEliminar"
      @confirmar="confirmarEliminar"
    />
  </div>
</template>
