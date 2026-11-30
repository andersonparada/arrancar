<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import ListaDeDocumentosPorCobrar from '../componentes/ListaDeDocumentosPorCobrar.vue';
import { AVISO_DE_TOTALES_PARCIALES, detallesDeTotales, totalesDelResultado } from '../composables/estado-de-cuenta';
import { cantidadDeFiltros } from '../composables/filtros-de-documentos';
import { usarContrasenaDelCliente } from '../composables/usar-contrasena-del-cliente';
import { usarListaDeDocumentos } from '../composables/usar-lista-de-documentos';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

/** El estado de cuenta de un cliente: sus documentos con saldo, vencidos y notas a favor, con los totales de la empresa activa. */
const props = defineProps<{ clienteId: string }>();
const ventana = VENTANAS_CUENTAS_POR_COBRAR.estadoDeCuenta;
const { puede } = usarSesion();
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
    />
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
