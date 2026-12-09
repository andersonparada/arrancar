<script setup lang="ts">
import { computed, reactive } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import AccionesDeConciliacion from '../componentes/conciliaciones/AccionesDeConciliacion.vue';
import ColumnaDeLosLibros from '../componentes/conciliaciones/ColumnaDeLosLibros.vue';
import ColumnaDelEstadoDeCuenta from '../componentes/conciliaciones/ColumnaDelEstadoDeCuenta.vue';
import CuadroCuadratico from '../componentes/conciliaciones/CuadroCuadratico.vue';
import DatosDelCorteConciliado from '../componentes/conciliaciones/DatosDelCorteConciliado.vue';
import EncabezadoDeConciliacion from '../componentes/conciliaciones/EncabezadoDeConciliacion.vue';
import VentanaDeDevolucion from '../componentes/conciliaciones/VentanaDeDevolucion.vue';
import { proveerMonedaDeLaCuentaConId } from '../composables/comunes/moneda-inyectada';
import { tituloDeConciliar } from '../composables/conciliaciones/detalles-de-conciliacion';
import { usarDevolucionDeConciliacion } from '../composables/conciliaciones/usar-devolucion-de-conciliacion';
import { usarGuardadoDeConciliacion } from '../composables/conciliaciones/usar-guardado-de-conciliacion';
import { usarEstadoDeCuenta } from '../composables/conciliaciones/usar-estado-de-cuenta';
import { usarMarcadoDeCuotas } from '../composables/conciliaciones/usar-marcado-de-cuotas';
import { usarMarcadoDeMovimientos } from '../composables/conciliaciones/usar-marcado-de-movimientos';
import { apiConciliaciones, type Conciliacion } from '../servicios/conciliaciones.api';

const props = defineProps<{ conciliacionId: string }>();
const { datos: conciliacion, cargando } = usarCarga(
  () => apiConciliaciones.obtener(props.conciliacionId),
  null as Conciliacion | null,
  'No se pudo cargar la conciliación.',
);
const { marcados, candidatosConMarca, posfechadosConMarca, alternar } = usarMarcadoDeMovimientos(conciliacion);
const { cuotasMarcadas, cuotas, alternarCuota } = usarMarcadoDeCuotas(conciliacion);
const guardado = reactive(usarGuardadoDeConciliacion(conciliacion));
const devolucion = reactive(usarDevolucionDeConciliacion(conciliacion));

proveerMonedaDeLaCuentaConId(() => conciliacion.value?.cuentaBancariaId ?? null);
const archivo = usarEstadoDeCuenta(conciliacion);
const enProceso = computed(() => conciliacion.value?.estado === 'en_proceso');
const volver = { texto: 'Volver a conciliaciones', ruta: { name: 'bancos.conciliaciones' } };
const imprimir = (): void => window.print();
</script>

<template>
  <div class="space-y-4">
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <template v-else-if="conciliacion">
      <EncabezadoPagina :titulo="tituloDeConciliar(conciliacion)" :volver="volver" class="print:hidden">
        <BotonBase variante="secundario" @click="imprimir">Imprimir</BotonBase>
      </EncabezadoPagina>

      <EncabezadoDeConciliacion :conciliacion="conciliacion" />
      <DatosDelCorteConciliado v-if="conciliacion.corte" :corte="conciliacion.corte" />
      <CuadroCuadratico
        :libros="conciliacion.cuadratica.libros"
        :banco="conciliacion.cuadratica.banco"
        :saldo-inicial-del-banco="conciliacion.saldoInicialDelBancoDeLaApertura"
        :tarjeta="!!conciliacion.corte"
      />
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start print:grid-cols-1">
        <ColumnaDeLosLibros
          :conciliacion="conciliacion"
          :candidatos="candidatosConMarca"
          :posfechados="posfechadosConMarca"
          :cuotas="cuotas"
          :avisos="guardado.avisosDeMarcas"
          :editable="enProceso"
          @alternar="alternar"
          @alternar-cuota="alternarCuota"
          @guardar="guardado.guardarMarcas(marcados, cuotasMarcadas)"
        />
        <ColumnaDelEstadoDeCuenta
          :conciliacion="conciliacion"
          :direccion="archivo.direccion.value"
          :guardando-saldo="guardado.guardando"
          :error-del-saldo="guardado.errores.saldoEstadoDeCuenta"
          :enviando-archivo="archivo.enviando.value"
          :error-del-archivo="archivo.error.value"
          @guardar-saldo="guardado.guardarSaldo"
          @subir="archivo.subir"
          @quitar="archivo.quitar"
        />
      </div>

      <AccionesDeConciliacion
        :conciliacion="conciliacion"
        :guardando="guardado.guardando"
        @terminar="guardado.terminar"
        @devolver="devolucion.abrir"
        @autorizar="guardado.autorizar"
      />
    </template>

    <VentanaDeDevolucion
      v-model:motivo="devolucion.motivo"
      :abierta="devolucion.abierta"
      :enviando="devolucion.enviando"
      :errores="devolucion.errores"
      @cerrar="devolucion.cerrar"
      @devolver="devolucion.confirmar"
    />
  </div>
</template>
