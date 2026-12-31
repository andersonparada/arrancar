import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../../core/compartido/dominio/errores.js';
import { caminoDeLaDevolucion, type CaminoDeDevolucion } from '../../../../dominio/camino-de-devolucion.js';
import type { VentaConCertificadorLeida } from '../../../../dominio/factura-electronica.js';
import { FacturaRechazadaPorLaSat } from '../../../../dominio/errores-de-facturas.js';
import { exigirPlazoDeAnulacion } from '../../../../dominio/tramite-fel.js';
import type { VentaPorDevolver } from '../../../puertos/puertos-de-devoluciones-de-venta.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';

export interface VentaPorEncaminar {
  operador: Operador;
  venta: VentaPorDevolver;
  certificada: VentaConCertificadorLeida;
}

/** Si la factura todavía se puede anular en línea; lo que el libro o la SAT no dejen cuenta como que no. */
async function anulableEnLinea(
  dependencias: DependenciasDeDevolverConCertificador,
  { operador, venta, certificada }: VentaPorEncaminar,
): Promise<boolean> {
  const { certificaciones, anulaciones, ajustes, reloj } = dependencias;
  const certificacion = (await certificaciones.buscar(venta.certificacionId!))!;
  try {
    await dependencias.unidadDeTrabajo.aislar(async () => {
      const { venceEl } = await anulaciones.revisarEnElLibro(operador, certificacion.documentoDeLibroId!);
      exigirPlazoDeAnulacion({
        ...{ hoy: await reloj.hoy(operador), venceEl, fechaDeEmision: certificacion.fechaDeEmision },
        esConsumidorFinal: certificada.receptor.clase === 'cf',
        diasParaConsumidorFinal: await ajustes.diasParaConsumidorFinal(operador),
      });
    });
    return true;
  } catch (error) {
    if (!(error instanceof ErrorEsperado)) throw error;
    return false;
  }
}

export async function caminoDeLaVenta(
  dependencias: DependenciasDeDevolverConCertificador,
  datos: VentaPorEncaminar,
): Promise<CaminoDeDevolucion> {
  const { operador, venta, certificada } = datos;
  const situacion = {
    claseDeReceptor: certificada.receptor.clase,
    conFicha: venta.clienteId !== null,
    notasAConsumidorFinal: await dependencias.ajustes.notasAConsumidorFinal(operador),
  };
  // La nota no depende del plazo de anulación: no se consulta el libro de más.
  const conNota = caminoDeLaDevolucion({ ...situacion, anulableEnLinea: false }) === 'nota_del_certificador';
  const anulable = !conNota && (await anulableEnLinea(dependencias, datos));
  return caminoDeLaDevolucion({ ...situacion, anulableEnLinea: anulable });
}

/** La venta certificada con los módulos encendidos; si no, `null` (no se nombra lo que la cuenta no tiene). */
export async function ventaConCertificador(
  { modulosDeCertificacion, ventasCertificadas }: DependenciasDeDevolverConCertificador,
  operador: Operador,
  ventaId: string,
): Promise<VentaConCertificadorLeida | null> {
  const venta = await ventasCertificadas.leer(ventaId);
  if (venta?.estadoFiscal !== 'certificado') return null;
  if (!(await modulosDeCertificacion.estanActivos(operador))) return null;
  if (venta.rechazadaPorLaSat) throw new FacturaRechazadaPorLaSat();
  return venta;
}
