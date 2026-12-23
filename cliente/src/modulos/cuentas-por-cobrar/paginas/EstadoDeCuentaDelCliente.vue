<script setup lang="ts">
import { FileMinus2, PiggyBank, ScrollText, Wallet } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import ListaDeDocumentosPorCobrar from '../componentes/ListaDeDocumentosPorCobrar.vue';
import { notaConSaldoLibre, rutaParaAplicar } from '../composables/aplicaciones/edicion-de-aplicacion';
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
import { VENTANAS_DE_APLICACIONES } from '../textos-de-aplicaciones';

/** El estado de cuenta de un cliente: sus documentos con saldo, vencidos y notas a favor, con los totales de la empresa activa. */
const props = defineProps<{ clienteId: string }>();
const ventana = VENTANAS_CUENTAS_POR_COBRAR.estadoDeCuenta;
const sesion = usarSesion();
const { puede } = sesion;
const MAXIMO_POR_PAGINA = 200;
const lista = usarListaDeDocumentos(() => props.clienteId, MAXIMO_POR_PAGINA);
const contrasena = usarContrasenaDelCliente(lista.documentos, lista.recargar);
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
const router = useRouter();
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
      <BotonBase
        v-if="puede('cuentas-por-cobrar.cobros.ver')"
        variante="secundario"
        :icono="PiggyBank"
        @click="router.push({ name: 'cuentas-por-cobrar.saldos-a-favor', query: { clienteId: props.clienteId } })"
      >
        Saldo a favor
      </BotonBase>
      <BotonBase
        v-permiso="'cuentas-por-cobrar.reportes-de-cartera.ver'"
        variante="secundario"
        :icono="ScrollText"
        @click="
          router.push({
            name: 'cuentas-por-cobrar.reportes-de-cartera',
            params: { reporte: 'estado-de-cuenta' },
            query: { clienteId: props.clienteId },
          })
        "
      >
        Imprimir o exportar
      </BotonBase>
      <BotonBase
        v-if="conApertura"
        variante="secundario"
        :icono="Wallet"
        @click="router.push({ name: 'cuentas-por-cobrar.apertura', query: { clienteId: props.clienteId } })"
      >
        Cuenta de apertura
      </BotonBase>
      <BotonBase
        v-if="hayNotasPorAplicar"
        v-permiso="'cuentas-por-cobrar.cobros.aplicar'"
        variante="secundario"
        :icono="FileMinus2"
        @click="router.push(rutaParaAplicar(props.clienteId))"
      >
        {{ VENTANAS_DE_APLICACIONES.aplicarDesdeElEstadoDeCuenta }}
      </BotonBase>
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
    <ListaDeDocumentosPorCobrar
      :lista="lista"
      :contrasena="contrasena"
      :puede-anotar="puede('cuentas-por-cobrar.documentos.editar')"
      :mostrar-cliente="false"
    />
  </div>
</template>
