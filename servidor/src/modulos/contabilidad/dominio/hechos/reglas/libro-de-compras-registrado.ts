import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { fechaDeEfectoDeLaCompra } from './fecha-de-efecto-de-la-compra.js';
import { glosaDe, numeroDeDocumento } from './glosas.js';
import { esDeEjercicioCerrado, lineasDeCostoDeLaCompra, lineasDeCostoDeLaNota } from './libro-de-compras-lineas.js';

export const RECURSO_DE_DOCUMENTOS_DE_COMPRA = 'libro-de-compras.documentos';
/** El alta de una compra o nota en el libro, y su anulación. */
export const ALTA_DE_LA_COMPRA = 'libro-de-compras.documento_registrado';
export const ANULACION_DE_LA_COMPRA = 'libro-de-compras.documento_anulado';

const NOMBRES_DE_TIPO: Record<string, string> = {
  nota_de_credito: 'Nota de crédito',
  nota_de_debito: 'Nota de débito',
  recibo: 'Recibo',
};

/** Con «Compras ya pagadas» también es deuda: la salda el pago, en su propia partida. */
export const esDeudaDelProveedor = (destino: string): boolean =>
  destino === 'cuentas-por-pagar' || destino === 'libro-de-compras';

/** Lo que se le debe al proveedor (o lo que queda por asignar a un fondo o anticipo): el total menos lo retenido. */
function contrapartida(datos: DatosDeDocumentoRegistrado, montoCentavos: number): LineaPlanificada {
  const lado = (esDebe: boolean) => (esDebe ? { debe: montoCentavos, haber: 0 } : { debe: 0, haber: montoCentavos });
  const esNota = datos.tipo === 'nota_de_credito';
  const base = esDeudaDelProveedor(datos.destino)
    ? { rol: 'proveedores' as const, proveedorId: datos.proveedorId }
    : { rol: 'documentos_por_asignar' as const, documentoId: datos.documentoId };
  return { ...base, ...lado(esNota) };
}

function lineasDeRetenciones(datos: DatosDeDocumentoRegistrado): LineaPlanificada[] {
  const esNota = datos.tipo === 'nota_de_credito';
  return datos.retenciones.map((retencion) => ({
    rol: 'retencion_por_pagar',
    llave: retencion.regla,
    debe: esNota ? retencion.montoCentavos : 0,
    haber: esNota ? 0 : retencion.montoCentavos,
  }));
}

/** La factura que corrige una nota; su `fechaDeEfecto` en el evento trae la emisión real. */
const facturaDe = ({ documentoAfectado }: DatosDeDocumentoRegistrado) =>
  documentoAfectado && {
    documentoId: documentoAfectado.documentoId,
    fechaEmision: documentoAfectado.fechaDeEfecto,
  };

/**
 * Una factura, recibo, nota de débito o nota de crédito del proveedor registrada en el libro (§7): provisiona el gasto,
 * el IVA y las retenciones el día de su emisión o, si es anterior, el del inicio vigente de la empresa. Va a Proveedores si el destino es Cuentas por pagar o el propio libro y a
 * `documentos_por_asignar` si es Caja chica o Cuentas por liquidar.
 */
export class ReglaDeDocumentoRegistrado implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.documento_registrado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    // La 2 no sabe del puente: sus líneas de inventario van a gasto, como cuando se registraron (CT-INV, D-1).
    if (evento.version !== 2 && evento.version !== 3) throw new VersionNoSoportada(evento.nombre, evento.version);
    const datos = datosDelEvento<DatosDeDocumentoRegistrado>(evento);
    const costo =
      datos.tipo === 'nota_de_credito'
        ? lineasDeCostoDeLaNota(datos.lineas, esDeEjercicioCerrado(facturaDe(datos), contexto))
        : lineasDeCostoDeLaCompra(datos.lineas);
    const retenciones = lineasDeRetenciones(datos);
    const retenido = datos.retenciones.reduce((suma, retencion) => suma + retencion.montoCentavos, 0);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fechaDeEfectoDeLaCompra(datos.fechaEmision, contexto.inicioDeLaEmpresa),
        glosa: glosaDe(`${NOMBRES_DE_TIPO[datos.tipo] ?? 'Factura'} ${numeroDeDocumento(datos.serie, datos.numero)}`),
        origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoId },
        lineas: [...costo, ...retenciones, contrapartida(datos, datos.totalCentavos - retenido)],
      },
    };
  }
}
