import type { DatosDeReciboRespaldado } from '../../../../core/contratos/libro-de-compras.contratos.js';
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
import { reglasDePagosDeCompras } from './libro-de-compras-pagos.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA, ReglaDeDocumentoRegistrado } from './libro-de-compras-registrado.js';
import { esDeEjercicioCerrado } from './libro-de-compras-lineas.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';

/**
 * De dónde sale el IVA de una línea: del puente (lo cancela la rebaja de Inventarios o la recepción, ya sin IVA) o del
 * mismo gasto; si el ejercicio del recibo ya cerró, es recuperación de costos.
 */
function abonoDe(linea: DatosDeReciboRespaldado['lineas'][number], cerrado: boolean): LineaPlanificada {
  const lado = { debe: 0, haber: linea.ivaCentavos };
  if (linea.enPuente) return { rol: 'puente_compras_de_inventario', ...lado };
  if (cerrado) return { ...RECUPERACION_DE_COSTOS, ...lado };
  return { rol: 'gasto_por_concepto', llave: linea.conceptoId, ...lado };
}

/**
 * La factura de uno o varios recibos (FAC-LLEGA): Debe IVA crédito fiscal / Haber donde estaba ese IVA como costo. La deuda no
 * cambia. Su anulación la revierte como la de cualquier documento (`documento_anulado`).
 */
export class ReglaDeReciboRespaldado implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.recibo_respaldado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<DatosDeReciboRespaldado>(evento);
    const cerrado = (fechaEmision: string): boolean =>
      esDeEjercicioCerrado({ documentoId: datos.reciboId, fechaEmision }, contexto);
    const iva = datos.lineas.reduce((suma, linea) => suma + linea.ivaCentavos, 0);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fechaDeEfectoDeLaCompra(datos.fecha, contexto.inicioDeLaEmpresa),
        glosa: glosaDe(`Factura ${numeroDeDocumento(datos.serie, datos.numero)} que respalda recibos`),
        origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoId },
        lineas: [
          { rol: 'iva_credito_fiscal', debe: iva, haber: 0 },
          ...datos.lineas.map((linea) => abonoDe(linea, cerrado(linea.fechaDelRecibo ?? datos.fechaDelRecibo))),
        ],
      },
    };
  }
}

/** La compra registrada en el libro, la factura que llega después de un recibo y los pagos de «Compras ya pagadas». */
export const reglasDeComprasDelLibro = (): ReglaDeHecho[] => [
  new ReglaDeDocumentoRegistrado(),
  new ReglaDeReciboRespaldado(),
  ...reglasDePagosDeCompras(),
];
