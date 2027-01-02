import { computed, ref, watch, type Ref } from 'vue';
import { apiPagos, type PagosDeUnDocumento } from '../../servicios/pagos.api';
import type { RespuestaDeDocumento } from '../../servicios/registro-de-documentos.api';
import type { EdicionDeDocumento } from '../documentos/edicion-de-documento';
import { familiaDelCodigo } from '../documentos/tipos-de-documento-sat';
import { pendientesDelDinero, pendientesDelPago } from './edicion-de-pago';
import { retencionesPorImpuesto, type DatosDeLaFactura } from './datos-de-la-factura';
import { usarModulosDelPago, usarOpcionesDePago, type OpcionesDelPago } from './usar-opciones-de-pago';

interface Datos {
  edicion: EdicionDeDocumento;
  previa: Ref<RespuestaDeDocumento | null>;
}

/** El día del pago propone el de la factura mientras el usuario no escriba otro. */
function proponerElDiaDelPago(edicion: EdicionDeDocumento): void {
  watch(
    () => edicion.fechaEmision,
    (nueva, anterior) => {
      if (edicion.pago.fecha === '' || edicion.pago.fecha === anterior) edicion.pago.fecha = nueva;
    },
    { immediate: true },
  );
}

/** Lo que ya se le pagó a la factura que rebaja la nota; `null` si no se puede saber. */
function usarPagosDeLaFactura(edicion: EdicionDeDocumento, esNota: () => boolean) {
  const pagos = ref<PagosDeUnDocumento | null>(null);
  watch(
    () => (esNota() ? edicion.documentoAfectadoId : null),
    async (id) => {
      pagos.value = null;
      if (!id) return;
      const respuesta = await apiPagos.consultar(id).catch(() => null);
      if (edicion.documentoAfectadoId === id) pagos.value = respuesta;
    },
    { immediate: true },
  );
  return pagos;
}

function datosDeLaFactura({ edicion, previa }: Datos): DatosDeLaFactura | undefined {
  const documento = previa.value?.documento;
  if (!documento) return undefined;
  return {
    neto: Number(documento.netoAPagar),
    retenciones: retencionesPorImpuesto(documento.retenciones),
    moneda: documento.moneda,
    fechaEmision: edicion.fechaEmision,
  };
}

function pendientesDeLaCompra(
  { pago }: EdicionDeDocumento,
  {
    conBancos,
    factura,
    opciones,
  }: { conBancos: boolean; factura?: DatosDeLaFactura | undefined; opciones: OpcionesDelPago },
): string[] {
  const retenidos = factura?.retenciones.map(({ impuesto }) => impuesto);
  return pendientesDelPago(pago, { conBancos, retenidos, guardado: opciones.dineroGuardado });
}

/** «¿Ya se pagó?» y «¿Qué pasó con ese dinero?» dentro del registro: cuándo se preguntan y qué falta. */
export function usarPagoDelRegistro(datos: Datos) {
  const { edicion, previa } = datos;
  const { conBancos } = usarModulosDelPago();
  const conPagos = computed(() => edicion.destino === 'libro-de-compras');
  const esNota = computed(() => familiaDelCodigo(edicion.tipoDte) === 'nota_de_credito');
  const pagados = usarPagosDeLaFactura(edicion, () => conPagos.value && esNota.value);
  const preguntaElDinero = computed(() => {
    const total = Number(previa.value?.documento.totales.total ?? 0);
    const actual = pagados.value;
    return !!actual?.pagos.some((pago) => pago.sentido === 'pago') && total > Number(actual.saldo);
  });
  const factura = computed(() => datosDeLaFactura(datos));
  proponerElDiaDelPago(edicion);

  const opciones = usarOpcionesDePago(conPagos, {
    sentido: () => (esNota.value ? 'devolucion' : 'pago'),
    fecha: () => (esNota.value ? edicion.dinero.devolucion.fecha : edicion.pago.fecha),
    proveedorId: () => edicion.proveedorId,
  });
  const pendientes = computed(() => {
    if (!conPagos.value) return [];
    if (esNota.value) return preguntaElDinero.value ? pendientesDelDinero(edicion.dinero, conBancos) : [];
    return pendientesDeLaCompra(edicion, { conBancos, factura: factura.value, opciones: opciones.value });
  });
  return { conPagos, esNota, preguntaElDinero, factura, opciones, pendientes };
}

export type PagoDelRegistro = ReturnType<typeof usarPagoDelRegistro>;
