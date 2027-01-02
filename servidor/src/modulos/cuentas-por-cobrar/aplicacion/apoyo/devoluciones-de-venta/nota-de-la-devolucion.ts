import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { lineasParaElLibro } from '../../../dominio/venta-con-factura.js';
import type { LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import type { NotaDeLaDevolucion } from '../../dto/devolucion-de-venta.dto.js';
import type { CertificacionGuardada } from '../../puertos/puertos-de-certificaciones.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import type { PlanDeDevolucion } from './preparador.js';

export interface NotaPorAnotar {
  operador: Operador;
  plan: PlanDeDevolucion;
  nota: NotaDeLaDevolucion;
}

export interface NotaAnotada {
  certificacionId: string;
  /** El abono que la cartera creó con la nota, ya aplicado a la factura hasta lo que faltaba cobrar. */
  abonoId: string;
  avisos: string[];
}

/** Las líneas de la nota: cada una conserva la clase fiscal y el concepto de la suya en la factura. */
function lineasDeLaNota({ filas, vendidas }: PlanDeDevolucion) {
  const conDinero = filas.filter((fila) => fila.montoCentavos > 0);
  const lineas = conDinero.map((fila) => {
    const vendida = vendidas.find((linea) => linea.lineaId === fila.lineaId)!;
    const { conceptoDeIngresoId, descripcion, claseFiscal, tipo } = vendida;
    return { conceptoDeIngresoId, descripcion, tipo, claseFiscal: claseFiscal as LineaCalculada['claseFiscal'] };
  });
  return lineasParaElLibro(
    lineas,
    conDinero.map((fila) => fila.montoCentavos),
  );
}

async function anotarEnElLibro(
  { notas }: DependenciasDeDevolverVenta,
  { operador, plan, nota }: NotaPorAnotar,
  factura: CertificacionGuardada,
) {
  const { tipoDte, serie, numero, autorizacion, fechaDeEmision, iva } = nota;
  return notas.registrarNota(operador, {
    ...{ tipoDte, serie, numero, autorizacionFel: autorizacion, fechaEmision: fechaDeEmision },
    clienteId: plan.venta.clienteId!,
    documentoDeLaFacturaId: factura.documentoDeLibroId!,
    ivaDelDteCentavos: iva ? aCentavos(iva) : null,
    lineas: lineasDeLaNota(plan),
  });
}

/**
 * Anota la nota en el Libro de ventas (que da de alta el abono en la cartera) y la guarda como certificación de la
 * devolución.
 * @throws RequiereLibroDeVentas, CertificacionFelInmutable y las del Libro de ventas.
 */
export async function anotarLaNota(
  dependencias: DependenciasDeDevolverVenta,
  pedido: NotaPorAnotar,
): Promise<NotaAnotada> {
  const { operador, plan, nota } = pedido;
  await dependencias.moduloDeFacturas.exigirActivo(operador);
  const factura = (await dependencias.certificaciones.buscar(plan.venta.certificacionId!))!;
  const registrada = await anotarEnElLibro(dependencias, pedido, factura);
  const certificacionId = await dependencias.certificaciones.registrar({
    ...{ empresaId: operador.empresaId, origen: 'devolucion', tipoDte: nota.tipoDte },
    ...{ autorizacion: nota.autorizacion, serie: registrada.serie, numero: registrada.numero },
    ...{ fechaDeEmision: nota.fechaDeEmision, nitDelEmisor: factura.nitDelEmisor! },
    documentoDeLibroId: registrada.documentoId,
  });
  const abono = await dependencias.documentos.buscarPorDocumentoDeLibro(registrada.documentoId, true);
  return { certificacionId, abonoId: abono!.id, avisos: registrada.avisos };
}
