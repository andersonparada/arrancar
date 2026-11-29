<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import AccionesDeConciliacion from '../componentes/conciliaciones/AccionesDeConciliacion.vue';
import ColumnaDelEstadoDeCuenta from '../componentes/conciliaciones/ColumnaDelEstadoDeCuenta.vue';
import CuadroCuadratico from '../componentes/conciliaciones/CuadroCuadratico.vue';
import EncabezadoDeConciliacion from '../componentes/conciliaciones/EncabezadoDeConciliacion.vue';
import AvisosDeLaConciliacion from '../componentes/conciliaciones/AvisosDeLaConciliacion.vue';
import CandidatosDeConciliacion from '../componentes/conciliaciones/CandidatosDeConciliacion.vue';
import NotasMarcadasEnConciliacion from '../componentes/conciliaciones/NotasMarcadasEnConciliacion.vue';
import PartidasDeConciliacion from '../componentes/conciliaciones/PartidasDeConciliacion.vue';
import SaldoDelEstadoDeCuenta from '../componentes/conciliaciones/SaldoDelEstadoDeCuenta.vue';

import VentanaDeDevolucion from '../componentes/conciliaciones/VentanaDeDevolucion.vue';
import { periodoDeConciliacion } from '../composables/conciliaciones/detalles-de-conciliacion';
import { usarDevolucionDeConciliacion } from '../composables/conciliaciones/usar-devolucion-de-conciliacion';
import { usarGuardadoDeConciliacion } from '../composables/conciliaciones/usar-guardado-de-conciliacion';
import { usarEstadoDeCuenta } from '../composables/conciliaciones/usar-estado-de-cuenta';
import { usarMarcadoDeMovimientos } from '../composables/conciliaciones/usar-marcado-de-movimientos';
import { apiConciliaciones, type Conciliacion } from '../servicios/conciliaciones.api';

const props = defineProps<{ conciliacionId: string }>();
const { datos: conciliacion, cargando } = usarCarga(
  () => apiConciliaciones.obtener(props.conciliacionId),
  null as Conciliacion | null,
  'No se pudo cargar la conciliación.',
);
const { marcados, candidatosConMarca, posfechadosConMarca, alternar } = usarMarcadoDeMovimientos(conciliacion);
const {
  guardando,
  errores: erroresDelGuardado,
  avisosDeMarcas,
  guardarMarcas,
  guardarSaldo,
  terminar,
  autorizar,
} = usarGuardadoDeConciliacion(conciliacion);
const {
  abierta: devolucionAbierta,
  motivo: devolucionMotivo,
  enviando: devolviendo,
  errores: erroresDeDevolucion,
  abrir: abrirDevolucion,
  cerrar: cerrarDevolucion,
  confirmar: confirmarDevolucion,
} = usarDevolucionDeConciliacion(conciliacion);

const archivo = usarEstadoDeCuenta(conciliacion);
const enProceso = computed(() => conciliacion.value?.estado === 'en_proceso');
const volver = { texto: 'Volver a conciliaciones', ruta: { name: 'bancos.conciliaciones' } };
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <template v-else-if="conciliacion">
      <EncabezadoPagina
        :titulo="`Conciliar ${periodoDeConciliacion(conciliacion)}`"
        :volver="volver"
        class="print:hidden"
      >
        <BotonBase variante="secundario" @click="imprimir">Imprimir</BotonBase>
      </EncabezadoPagina>

      <EncabezadoDeConciliacion :conciliacion="conciliacion" />
      <CuadroCuadratico
        :libros="conciliacion.cuadratica.libros"
        :banco="conciliacion.cuadratica.banco"
        :saldo-inicial-del-banco="conciliacion.saldoInicialDelBancoDeLaApertura"
      />
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start print:grid-cols-1">
        <div class="min-w-0 space-y-4">
          <SaldoDelEstadoDeCuenta :saldo="conciliacion.saldoQueDebeMostrarElEstadoDeCuenta" />
          <PartidasDeConciliacion :partidas="conciliacion.partidas" />
          <NotasMarcadasEnConciliacion :conciliacion="conciliacion" />
          <div v-if="enProceso" v-permiso="'bancos.conciliaciones.conciliar'" class="flex justify-end print:hidden">
            <button
              type="button"
              class="text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
              @click="guardarMarcas(marcados)"
            >
              Guardar marcas
            </button>
          </div>
          <AvisosDeLaConciliacion :avisos="avisosDeMarcas" />
          <CandidatosDeConciliacion
            :movimientos="candidatosConMarca"
            :posfechados="posfechadosConMarca"
            :editable="enProceso"
            @alternar="alternar"
          />
        </div>
        <ColumnaDelEstadoDeCuenta
          :conciliacion="conciliacion"
          :direccion="archivo.direccion.value"
          :guardando-saldo="guardando"
          :error-del-saldo="erroresDelGuardado.saldoEstadoDeCuenta"
          :enviando-archivo="archivo.enviando.value"
          :error-del-archivo="archivo.error.value"
          @guardar-saldo="guardarSaldo"
          @subir="archivo.subir"
          @quitar="archivo.quitar"
        />
      </div>

      <AccionesDeConciliacion
        :conciliacion="conciliacion"
        :guardando="guardando"
        @terminar="terminar"
        @devolver="abrirDevolucion"
        @autorizar="autorizar"
      />
    </template>

    <VentanaDeDevolucion
      v-model:motivo="devolucionMotivo"
      :abierta="devolucionAbierta"
      :enviando="devolviendo"
      :errores="erroresDeDevolucion"
      @cerrar="cerrarDevolucion"
      @devolver="confirmarDevolucion"
    />
  </div>
</template>
