import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import {
  exigirInteresDeLaNota,
  NotaDeVentaNoAdmitida,
  tipoDeNotaDeVenta,
  tratamientoDeLaNota,
  type TipoDeNotaDeVenta,
} from '../../../dominio/nota-de-venta.js';
import { exigirQueLaRebajaQuepa } from '../../../dominio/tope-de-rebajas.js';
import type { PedidoDeNotaDeVenta, RevisionDeNotaDeVentaDto } from '../../dto/nota-de-venta.dto.js';
import { ensayarEnElLibro } from '../ensayo-en-el-libro.js';
import type { DependenciasDeNotasDeVenta } from './dependencias.js';
import { lineaDelLibro } from './documento-de-la-nota.js';
import { interesCobrableDe, type InteresCobrable } from './interes-de-la-nota.js';
import { situacionDeLaVenta, type SituacionDeLaVenta } from './situacion.js';

export interface NotaPreparada {
  situacion: SituacionDeLaVenta;
  tipoDte: TipoDeNotaDeVenta;
  montoCentavos: number;
  interes: InteresCobrable | null;
  hoy: string;
  revision: RevisionDeNotaDeVentaDto;
}

export interface PedidoPorPreparar {
  pedido: PedidoDeNotaDeVenta;
  asignaciones: AsignacionesDelUsuario;
}

/** El cargo queda tomado antes de calcular: nadie más cobra ni perdona ese interés mientras se pide. */
async function exigirInteres(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  datos: PedidoPorPreparar & { situacion: SituacionDeLaVenta; hoy: string; montoCentavos: number },
): Promise<InteresCobrable | null> {
  const { pedido, montoCentavos, situacion } = datos;
  if (!pedido.interes) return null;
  const { cargoId } = situacion.venta;
  if (cargoId) await dependencias.intereses.intereses.bloquear([cargoId]);
  const interes = await interesCobrableDe(dependencias, operador, datos);
  exigirInteresDeLaNota({ clase: pedido.clase, montoCentavos }, interes?.pendienteCentavos ?? null);
  return interes;
}

/** El Libro no limita la nota de abono: el tope de toda rebaja se exige aquí. */
async function exigirTope(
  { notasSobreLaFactura }: DependenciasDeNotasDeVenta,
  { pedido, situacion, montoCentavos }: PedidoPorPreparar & { situacion: SituacionDeLaVenta; montoCentavos: number },
): Promise<void> {
  if (pedido.clase !== 'rebaja') return;
  const sumas = await notasSobreLaFactura.sumas(situacion.factura.documentoDeLibroId!);
  exigirQueLaRebajaQuepa(sumas, montoCentavos);
}

/** El total, el IVA y los avisos que dará el libro, sin dejar nada escrito. */
async function revisionEnElLibro(
  { libro, unidadDeTrabajo }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { pedido, situacion, tipoDte, montoCentavos, hoy }: PedidoPorPreparar & Omit<NotaPreparada, 'interes' | 'revision'>,
): Promise<RevisionDeNotaDeVentaDto> {
  const { totalCentavos, ivaCentavos, avisos } = await ensayarEnElLibro(unidadDeTrabajo, (numeracion) =>
    libro.registrarNota(operador, {
      ...{ tipoDte, ...numeracion, fechaEmision: hoy, clienteId: situacion.venta.clienteId! },
      documentoDeLaFacturaId: situacion.factura.documentoDeLibroId!,
      ivaDelDteCentavos: null,
      lineas: [lineaDelLibro(situacion, { ...pedido, montoCentavos })],
    }),
  );
  return { tipoDte, total: deCentavos(totalCentavos), iva: deCentavos(ivaCentavos), avisos };
}

/**
 * Lo que se revisa antes de pedir la nota, con la venta tomada.
 * @throws NotaDeVentaNoAdmitida, NotaSinLineaElegida, InteresNoVaEnLaNota, RebajaExcedeLaFactura,
 * RecursoNoEncontrado o las del Libro de ventas.
 */
export async function prepararLaNota(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  datos: PedidoPorPreparar,
): Promise<NotaPreparada> {
  const { ventaId, clase, monto, conceptoDeIngresoId, lineaId } = datos.pedido;
  const situacion = await situacionDeLaVenta(dependencias, operador, { ventaId, bloquear: true });
  if (situacion.razon) throw new NotaDeVentaNoAdmitida(situacion.razon);
  const conceptos = await dependencias.conceptos.listar();
  if (!conceptos.some((c) => c.id === conceptoDeIngresoId)) throw new RecursoNoEncontrado('El concepto de ingreso');
  tratamientoDeLaNota(situacion.detalle.lineas, lineaId);
  const montoCentavos = aCentavos(monto);
  const hoy = await dependencias.reloj.hoy(operador);
  const interes = await exigirInteres(dependencias, operador, { ...datos, situacion, hoy, montoCentavos });
  await exigirTope(dependencias, { ...datos, situacion, montoCentavos });
  const tipoDte = tipoDeNotaDeVenta(clase, situacion.factura.tipoDte);
  const preparada = { situacion, tipoDte, montoCentavos, hoy };
  const revision = await revisionEnElLibro(dependencias, operador, { ...datos, ...preparada });
  return { ...preparada, interes, revision };
}
