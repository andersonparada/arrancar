<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  esFacturaEspecial,
  esNotaDeDebito,
  llevaFacturaAfectada,
  opcionesDeTipoSat,
} from '../../composables/documentos/tipos-de-documento-sat';
import { serieObligatoria, type EdicionDeDocumento } from '../../composables/documentos/edicion-de-documento';
import {
  opcionesDeDestinos,
  opcionesDeFacturas,
  opcionesDePeriodoDelDocumento,
  opcionesDeProveedores,
} from '../../composables/documentos/reglas-del-formulario-de-documento';
import { textoInicialDeLasFacturas } from '../../composables/documentos/texto-de-las-facturas';
import {
  elegirLaFacturaQueCorrige,
  monedaAlElegirLaFactura,
  opcionDeFacturaAnterior,
  valorDelSelectorDeFactura,
} from '../../composables/documentos/edicion-de-factura-anterior';
import type { SugerenciasDeFacturasAnteriores } from '../../servicios/facturas-anteriores.api';
import CamposDeFacturaAnterior from './CamposDeFacturaAnterior.vue';
import CamposDeNotaDeDebito from './CamposDeNotaDeDebito.vue';
import type { ConceptoDeGasto } from '../../servicios/conceptos-de-gasto.api';
import type { DestinoDeDocumento, DocumentoEnLista } from '../../servicios/documentos.api';
import type { ProveedorParaRegistro } from '../../servicios/registro-de-documentos.api';

/** Quién, qué y cuándo: tipo, proveedor, destino, factura que rebaja la nota, número, fechas y período. */
const props = defineProps<{
  proveedores: ProveedorParaRegistro[];
  destinos: DestinoDeDocumento[];
  facturas: DocumentoEnLista[];
  conceptos: ConceptoDeGasto[];
  sugerencias: SugerenciasDeFacturasAnteriores;
  periodoPropuesto: string | null;
  fechaPropuesta: string | null;
  errores: Record<string, string>;
  /** El documento viene de un destino (un fondo): ese destino no se cambia. */
  destinoFijado?: boolean;
}>();
const edicion = defineModel<EdicionDeDocumento>({ required: true });

const tipos = opcionesDeTipoSat();
const opcionesDeProveedor = computed(() => [
  { valor: null, texto: 'Elija un proveedor' },
  ...opcionesDeProveedores(props.proveedores),
]);
const opcionesDeDestino = computed(() => [
  { valor: null, texto: 'Elija el destino' },
  ...opcionesDeDestinos(props.destinos),
]);
/** Con «Compras ya pagadas» como único destino no hay nada que escoger. */
const soloComprasPagadas = computed(() => props.destinos.join() === 'libro-de-compras');
const esDebito = computed(() => esNotaDeDebito(edicion.value.tipoDte));
const facturasDeLaNota = computed(() => {
  const facturas = opcionesDeFacturas(props.facturas, esDebito.value);
  const anterior = opcionDeFacturaAnterior(props.sugerencias.fechaDeInicio);
  const sinOpciones = facturas.length + anterior.length === 0;
  const texto = textoInicialDeLasFacturas({
    hayProveedor: edicion.value.proveedorId !== null,
    sinOpciones,
    esDebito: esDebito.value,
  });
  return [{ valor: null, texto }, ...anterior, ...facturas];
});
/** El selector «Factura que corrige» elige entre una factura del libro y «una factura del sistema anterior». */
const facturaElegida = computed({
  get: () => valorDelSelectorDeFactura(edicion.value.origenDeLaFactura, edicion.value.documentoAfectadoId),
  set: (valor: string | null) => {
    Object.assign(edicion.value, elegirLaFacturaQueCorrige(valor));
    edicion.value.moneda = monedaAlElegirLaFactura(valor, props.facturas) ?? edicion.value.moneda;
  },
});
const esDeSistemaAnterior = computed(() => edicion.value.origenDeLaFactura === 'anterior');
const periodos = computed(() =>
  opcionesDePeriodoDelDocumento(new Date(), edicion.value.periodo, props.periodoPropuesto),
);
const esEspecial = computed(() => esFacturaEspecial(edicion.value.tipoDte));
const ayudaDeLaRecepcion = computed(() => {
  if (esEspecial.value) return 'Se propone igual a la fecha de emisión.';
  return props.fechaPropuesta
    ? `Si la deja vacía se usa ${props.fechaPropuesta}.`
    : 'Si la deja vacía se usa la de hoy.';
});
const esNota = computed(() => llevaFacturaAfectada(edicion.value.tipoDte));
</script>

<template>
  <div class="@container">
    <div class="grid grid-cols-1 gap-4 @md:grid-cols-2 @2xl:grid-cols-3">
      <CampoSelector
        v-model="edicion.tipoDte"
        class="@md:col-span-2 @2xl:col-span-3"
        etiqueta="Tipo de documento (como dice el encabezado de la factura)"
        requerido
        :opciones="tipos"
        :error="errores.tipoDte"
        texto-completo
      />
      <CampoSelector
        v-model="edicion.proveedorId"
        etiqueta="Proveedor"
        requerido
        :opciones="opcionesDeProveedor"
        :error="errores.proveedorId"
      />
      <CampoSelector
        v-if="destinos.length > 0 && !soloComprasPagadas"
        v-model="edicion.destino"
        etiqueta="Destino"
        requerido
        :deshabilitado="destinoFijado || (esNota && !!edicion.documentoAfectadoId)"
        :opciones="opcionesDeDestino"
        :error="errores.destino"
      />
      <CampoSelector
        v-if="esNota"
        v-model="facturaElegida"
        class="@md:col-span-2 @2xl:col-span-3"
        :etiqueta="esDebito ? 'Factura que aumenta esta nota' : 'Factura que rebaja esta nota'"
        requerido
        :opciones="facturasDeLaNota"
        :error="errores.documentoAfectadoId"
      />
      <CamposDeFacturaAnterior
        v-if="esNota && esDeSistemaAnterior"
        v-model="edicion.facturaAnterior"
        class="@md:col-span-2 @2xl:col-span-3"
        :sugerencias="sugerencias"
        :errores="errores"
      />
      <CamposDeNotaDeDebito
        v-if="esDebito"
        v-model="edicion"
        class="@md:col-span-2 @2xl:col-span-3"
        :conceptos="conceptos"
        :errores="errores"
      />
      <CampoTexto
        v-model="edicion.serie"
        etiqueta="Serie"
        :requerido="serieObligatoria(edicion, esEspecial)"
        :longitud-maxima="40"
        :error="errores.serie"
        sin-correccion
      />
      <CampoTexto
        v-model="edicion.numero"
        etiqueta="Número"
        requerido
        :longitud-maxima="40"
        :error="errores.numero"
        sin-correccion
      />
      <CampoTexto
        v-model="edicion.fechaEmision"
        tipo="date"
        etiqueta="Fecha de emisión"
        requerido
        :error="errores.fechaEmision"
      />
      <CampoTexto
        v-model="edicion.fechaRecepcion"
        tipo="date"
        etiqueta="Fecha de recepción"
        :ayuda="ayudaDeLaRecepcion"
        :error="errores.fechaRecepcion"
      />
      <CampoSelector
        v-model="edicion.periodo"
        class="@md:col-span-2 @2xl:col-span-1"
        etiqueta="Período del libro"
        :opciones="periodos"
        :error="errores.periodo"
      />
    </div>
  </div>
</template>
