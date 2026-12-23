import type { GrupoPorAclarar, SinAclararDeCartera } from '../../../core/contratos/libro-de-ventas.contratos.js';
import { FAMILIAS_QUE_ADMITEN_NOTA, type TipoDeDocumento } from '../tipos-de-documento.js';

/** Lo que se sabe de un documento sin destino o cobrado de contado, en centavos. */
export interface DocumentoPorRevisar {
  tipo: TipoDeDocumento;
  estado: string;
  conCliente: boolean;
  conDestino: boolean;
  totalCentavos: number;
  /** Lo liquidado al registrar: todo, lo de contado y lo que quedó en «sin auxiliar». */
  liquidadoCentavos: number;
  contadoCentavos: number;
  /** Lo que se anotó al anular. */
  anotadoAlAnularCentavos: number;
  retencionesCentavos: number;
  porCobrarCentavos: number;
}

type Grupo = keyof SinAclararDeCartera;

/** Vigente, de un tipo que va a la cartera, sin destino y sin decir cómo se cobró. */
function estaSinAclarar({ tipo, estado, conDestino, liquidadoCentavos }: DocumentoPorRevisar): boolean {
  const vaALaCartera = tipo === 'nota_de_credito' || FAMILIAS_QUE_ADMITEN_NOTA.includes(tipo);
  return vaALaCartera && estado === 'vigente' && !conDestino && liquidadoCentavos === 0;
}

function sinDecirComoSeCobro(documento: DocumentoPorRevisar, consumidorFinalALaCartera: boolean): Grupo | null {
  if (!estaSinAclarar(documento)) return null;
  const sinClienteQueNoCuenta = !documento.conCliente && documento.tipo !== 'factura_cambiaria';
  if (sinClienteQueNoCuenta && !consumidorFinalALaCartera) return 'consumidorFinal';
  return documento.tipo === 'nota_de_credito' ? 'notasDeCredito' : 'facturas';
}

/** La retención que se descontó al cobrar de contado y ya no está completa. */
function retencionQueFalta(documento: DocumentoPorRevisar): number {
  if (documento.estado !== 'vigente' || documento.contadoCentavos === 0 || documento.porCobrarCentavos > 0) return 0;
  const esperada = documento.totalCentavos - documento.liquidadoCentavos;
  return Math.max(0, esperada - documento.retencionesCentavos);
}

const anuladoSinDecirDelDinero = (documento: DocumentoPorRevisar): boolean =>
  documento.estado === 'anulado' && documento.contadoCentavos > 0 && documento.anotadoAlAnularCentavos === 0;

const sumar = (grupo: GrupoPorAclarar, montoCentavos: number): void => {
  grupo.cantidad += 1;
  grupo.montoCentavos += montoCentavos;
};

const vacio = (): GrupoPorAclarar => ({ cantidad: 0, montoCentavos: 0 });

/** Cuenta, con cantidad y monto, lo que falta aclarar antes de poder decir que no hay nada pendiente. */
export function resumirSinAclarar(
  documentos: readonly DocumentoPorRevisar[],
  { consumidorFinalALaCartera }: { consumidorFinalALaCartera: boolean },
): SinAclararDeCartera {
  const resumen: SinAclararDeCartera = {
    facturas: vacio(),
    notasDeCredito: vacio(),
    consumidorFinal: vacio(),
    contadoConRetencion: vacio(),
    contadoAnulados: vacio(),
  };
  for (const documento of documentos) {
    const grupo = sinDecirComoSeCobro(documento, consumidorFinalALaCartera);
    if (grupo) sumar(resumen[grupo], documento.totalCentavos);
    const falta = retencionQueFalta(documento);
    if (falta > 0) sumar(resumen.contadoConRetencion, falta);
    if (anuladoSinDecirDelDinero(documento)) sumar(resumen.contadoAnulados, documento.contadoCentavos);
  }
  return resumen;
}
