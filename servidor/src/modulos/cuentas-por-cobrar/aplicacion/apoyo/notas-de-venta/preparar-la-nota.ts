import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import {
  avisosDelMonto,
  avisosDelTratamientoDelInteres,
  exigirInteresDeLaNota,
  lineasPorElegir,
  NotaDeVentaNoAdmitida,
  tipoDeNotaDeVenta,
  tratamientoDeLaNota,
  type TipoDeNotaDeVenta,
} from '../../../dominio/nota-de-venta.js';
import { exigirQueLaRebajaQuepa } from '../../../dominio/tope-de-rebajas.js';
import type { PedidoDeNotaDeVenta, RevisionDeNotaDeVentaDto } from '../../dto/nota-de-venta.dto.js';
import { revisarLaFichaDelSaldo } from '../devoluciones-de-venta/certificada/identificacion-del-saldo.js';
import { ensayarEnElLibro } from '../ensayo-en-el-libro.js';
import type { DependenciasDeNotasDeVenta } from './dependencias.js';
import { lineaDelLibro } from './documento-de-la-nota.js';
import { interesCobrableDe, type InteresCobrable } from './interes-de-la-nota.js';
import { rebajaPideSegundaPersona } from './segunda-persona.js';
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

async function avisosDelIva(
  { ajustes }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { detalle }: SituacionDeLaVenta,
): Promise<string[]> {
  return avisosDelTratamientoDelInteres(detalle.lineas, await ajustes.interesSobreLoExento(operador));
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

/**
 * El Libro no limita la nota de abono: el tope de toda rebaja se exige aquí, el de la factura y, si mezcla tratamientos
 * del IVA, el de las líneas del que corrige.
 */
async function exigirTope(
  { notasSobreLaFactura }: DependenciasDeNotasDeVenta,
  { pedido, situacion, montoCentavos }: PedidoPorPreparar & { situacion: SituacionDeLaVenta; montoCentavos: number },
): Promise<void> {
  if (pedido.clase !== 'rebaja') return;
  const documentoId = situacion.factura.documentoDeLibroId!;
  exigirQueLaRebajaQuepa(await notasSobreLaFactura.sumas(documentoId), montoCentavos);
  const { lineas } = situacion.detalle;
  if (lineasPorElegir(lineas).length === 0) return;
  const { claseFiscal } = tratamientoDeLaNota(lineas, pedido.lineaId);
  const sumas = await notasSobreLaFactura.sumas(documentoId, claseFiscal);
  exigirQueLaRebajaQuepa(sumas, montoCentavos, NOMBRES_DE_LAS_LINEAS[claseFiscal]);
}

const NOMBRES_DE_LAS_LINEAS = {
  gravada: 'gravadas',
  exenta: 'exentas',
  exportacion: 'de exportación',
  no_afecta: 'no afectas',
} as const;

/** Una rebaja de más de lo que se debe deja saldo a favor: se revisa a nombre de quién antes de pedirla. */
async function revisarElSaldoQueDejaria(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  { pedido, situacion, montoCentavos }: PedidoPorPreparar & { situacion: SituacionDeLaVenta; montoCentavos: number },
): Promise<string | null> {
  const { cargoId, clienteId } = situacion.venta;
  if (pedido.clase !== 'rebaja') return null;
  const cargo = cargoId ? await dependencias.consultasDeDocumentos.buscar(cargoId) : null;
  if (montoCentavos <= (cargo?.saldoCentavos ?? 0)) return null;
  return revisarLaFichaDelSaldo(dependencias, operador, clienteId!);
}

/** El total, el IVA y los avisos que dará el libro, sin dejar nada escrito. */
async function revisionEnElLibro(
  { libro, unidadDeTrabajo }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { pedido, situacion, tipoDte, montoCentavos, hoy }: PedidoPorPreparar & Omit<NotaPreparada, 'interes' | 'revision'>,
): Promise<Omit<RevisionDeNotaDeVentaDto, 'pideSegundaPersona'>> {
  const { totalCentavos, ivaCentavos, avisos } = await ensayarEnElLibro(unidadDeTrabajo, (numeracion) =>
    libro.registrarNota(operador, {
      ...{ tipoDte, ...numeracion, fechaEmision: hoy, clienteId: situacion.venta.clienteId! },
      documentoDeLaFacturaId: situacion.factura.documentoDeLibroId!,
      ivaDelDteCentavos: null,
      lineas: [lineaDelLibro(situacion, { ...pedido, montoCentavos })],
    }),
  );
  const grande = avisosDelMonto(pedido.clase, montoCentavos, situacion.detalle.totalCentavos);
  // El número del ensayo en el libro no es de ninguna nota: no se enseña.
  const delLibro = avisos.map((aviso) => aviso.replace(/La nota ENSAYO-\d+ dejó/, 'La nota dejará'));
  return { tipoDte, total: deCentavos(totalCentavos), iva: deCentavos(ivaCentavos), avisos: [...grande, ...delLibro] };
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
  tratamientoDeLaNota(situacion.detalle.lineas, lineaId, datos.pedido.interes);
  const delIva = datos.pedido.interes ? await avisosDelIva(dependencias, operador, situacion) : [];
  const montoCentavos = aCentavos(monto);
  const hoy = await dependencias.reloj.hoy(operador);
  const interes = await exigirInteres(dependencias, operador, { ...datos, situacion, hoy, montoCentavos });
  await exigirTope(dependencias, { ...datos, situacion, montoCentavos });
  const tipoDte = tipoDeNotaDeVenta(clase, situacion.factura.tipoDte);
  const preparada = { situacion, tipoDte, montoCentavos, hoy };
  const aviso = await revisarElSaldoQueDejaria(dependencias, operador, { ...datos, situacion, montoCentavos });
  const revision = await revisionEnElLibro(dependencias, operador, { ...datos, ...preparada });
  const avisos = [...delIva, ...revision.avisos, ...(aviso ? [aviso] : [])];
  const pide = clase === 'rebaja' && (await rebajaPideSegundaPersona(dependencias, operador, preparada));
  return { ...preparada, interes, revision: { ...revision, avisos, pideSegundaPersona: pide } };
}
