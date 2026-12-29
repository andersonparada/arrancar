<script setup lang="ts">
import { computed, toRef } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import AccionesDelEstadoDeCuenta from '../componentes/AccionesDelEstadoDeCuenta.vue';
import VentanaDeCastigo from '../componentes/castigos/VentanaDeCastigo.vue';
import ResumenDeIntereses from '../componentes/intereses/ResumenDeIntereses.vue';
import { usarResumenDeIntereses } from '../composables/intereses/usar-resumen-de-intereses';
import ListaDeDocumentosPorCobrar from '../componentes/ListaDeDocumentosPorCobrar.vue';
import { usarCastigar } from '../composables/castigos/usar-castigar';
import { usarPermisosDeCastigos } from '../composables/castigos/usar-permisos-de-castigos';
import { notaConSaldoLibre } from '../composables/aplicaciones/edicion-de-aplicacion';
import {
  AVISO_DE_TOTALES_PARCIALES,
  detallesDeTotales,
  hayCargosDeApertura,
  totalesDelResultado,
} from '../composables/estado-de-cuenta';
import { cantidadDeFiltros } from '../composables/filtros-de-documentos';
import { usarContrasenaDelCliente } from '../composables/usar-contrasena-del-cliente';
import { usarListaDeDocumentos } from '../composables/usar-lista-de-documentos';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

/** El estado de cuenta de un cliente: sus documentos con saldo, vencidos y notas a favor, con los totales de la empresa activa. */
const props = defineProps<{ clienteId: string }>();
const ventana = VENTANAS_CUENTAS_POR_COBRAR.estadoDeCuenta;
const sesion = usarSesion();
const { puede } = sesion;
const MAXIMO_POR_PAGINA = 200;
const lista = usarListaDeDocumentos(() => props.clienteId, MAXIMO_POR_PAGINA);
const { intereses: interesesDelCliente } = usarResumenDeIntereses(toRef(props, 'clienteId'));
const contrasena = usarContrasenaDelCliente(lista.documentos, lista.recargar);
const { crear: puedeCastigar } = usarPermisosDeCastigos();
const castigar = usarCastigar(lista.recargar);
const sinFiltros = computed(() => cantidadDeFiltros(lista.filtros) === 0);
const totales = computed(() =>
  totalesDelResultado({
    cargando: lista.cargando.value,
    fallo: lista.fallo.value,
    resultadoSinFiltros: lista.resultadoSinFiltros.value,
    documentos: lista.documentos.value,
    total: lista.total.value,
  }),
);
const conApertura = computed(
  () =>
    sesion.config('cuentas-por-cobrar.funciones.cartera', false) &&
    puede('cuentas-por-cobrar.cobros.aplicar-a-apertura') &&
    hayCargosDeApertura(lista.documentos.value),
);
const hayNotasPorAplicar = computed(() => lista.documentos.value.some(notaConSaldoLibre));
const cliente = computed(() => lista.documentos.value[0]?.clienteNombre ?? '');
const volver = {
  texto: VENTANAS_CUENTAS_POR_COBRAR.documentos.titulo,
  ruta: { name: 'cuentas-por-cobrar.documentos' },
};
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="cliente ? `${ventana.titulo}: ${cliente}` : ventana.titulo"
      :descripcion="ventana.descripcion"
      :volver="volver"
    >
      <AccionesDelEstadoDeCuenta
        :cliente-id="props.clienteId"
        :con-apertura="conApertura"
        :con-notas="hayNotasPorAplicar"
      />
    </EncabezadoPagina>
    <div class="mb-4" aria-live="polite">
      <DatosDelRegistro v-if="totales" :detalles="detallesDeTotales(totales)" />
      <p v-else-if="!sinFiltros" class="text-sm text-tierra-600 dark:text-tierra-300">
        Los totales se muestran con los filtros habituales (vigentes con saldo).
      </p>
      <p
        v-else-if="sinFiltros && !lista.cargando.value && !lista.fallo.value && lista.documentos.value.length > 0"
        class="text-sm text-trigo-700 dark:text-trigo-300"
      >
        {{ AVISO_DE_TOTALES_PARCIALES }}
      </p>
    </div>
    <ResumenDeIntereses :intereses="interesesDelCliente" :cliente-id="props.clienteId" class="mb-4" />
    <ListaDeDocumentosPorCobrar
      :lista="lista"
      :contrasena="contrasena"
      :puede-anotar="puede('cuentas-por-cobrar.documentos.editar')"
      :mostrar-cliente="false"
      :puede-castigar="puedeCastigar"
      @castigar="castigar.abrirPara"
    />
    <VentanaDeCastigo :castigar="castigar" />
  </div>
</template>
