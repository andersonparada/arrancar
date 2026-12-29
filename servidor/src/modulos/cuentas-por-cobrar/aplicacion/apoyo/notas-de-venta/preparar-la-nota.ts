import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import {
  exigirInteresDeLaNota,
  NotaDeVentaNoAdmitida,
  tipoDeNotaDeVenta,
  type TipoDeNotaDeVenta,
} from '../../../dominio/nota-de-venta.js';
import type { PedidoDeNotaDeVenta, RevisionDeNotaDeVentaDto } from '../../dto/nota-de-venta.dto.js';
import type { DependenciasDeNotasDeVenta } from './dependencias.js';
import { lineaDelLibro } from './documento-de-la-nota.js';
import { interesCobrableDe, type InteresCobrable } from './interes-de-la-nota.js';
import { situacionDeLaVenta, type SituacionDeLaVenta } from './situacion.js';

/** Deshace el ensayo del registro en el libro. */
class EnsayoTerminado extends Error {}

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

async function exigirInteres(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  datos: PedidoPorPreparar & { situacion: SituacionDeLaVenta; hoy: string; montoCentavos: number },
): Promise<InteresCobrable | null> {
  const { pedido, montoCentavos } = datos;
  if (!pedido.interes) return null;
  const interes = await interesCobrableDe(dependencias, operador, datos);
  exigirInteresDeLaNota({ clase: pedido.clase, montoCentavos }, interes?.pendienteCentavos ?? null);
  return interes;
}

/**
 * Anota la nota en el libro y lo deshace: el tope, el concepto y el mes declarado se dicen antes de pedirla, porque
 * certificada ya no se puede deshacer.
 */
async function ensayarEnElLibro(
  { libro, unidadDeTrabajo }: DependenciasDeNotasDeVenta,
  operador: Operador,
  { pedido, situacion, tipoDte, montoCentavos, hoy }: PedidoPorPreparar & Omit<NotaPreparada, 'interes' | 'revision'>,
): Promise<RevisionDeNotaDeVentaDto> {
  const ensayo = crypto.randomUUID();
  let revision: RevisionDeNotaDeVentaDto | null = null;
  try {
    await unidadDeTrabajo.aislar(async () => {
      const registrada = await libro.registrarNota(operador, {
        ...{ tipoDte, serie: 'ENSAYO', numero: ensayo.replaceAll(/\D/g, '').slice(0, 10) || '1' },
        ...{ autorizacionFel: ensayo.toUpperCase(), fechaEmision: hoy, clienteId: situacion.venta.clienteId! },
        documentoDeLaFacturaId: situacion.factura.documentoDeLibroId!,
        ivaDelDteCentavos: null,
        lineas: [lineaDelLibro(situacion, { ...pedido, montoCentavos })],
      });
      const { totalCentavos, ivaCentavos, avisos } = registrada;
      revision = { tipoDte, total: deCentavos(totalCentavos), iva: deCentavos(ivaCentavos), avisos };
      throw new EnsayoTerminado();
    });
  } catch (error) {
    if (!(error instanceof EnsayoTerminado)) throw error;
  }
  return revision!;
}

/**
 * Lo que se revisa antes de pedir la nota, con la venta tomada.
 * @throws NotaDeVentaNoAdmitida, InteresNoVaEnLaNota, RecursoNoEncontrado o las del Libro de ventas.
 */
export async function prepararLaNota(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  datos: PedidoPorPreparar,
): Promise<NotaPreparada> {
  const { ventaId, clase, monto, conceptoDeIngresoId } = datos.pedido;
  const situacion = await situacionDeLaVenta(dependencias, operador, { ventaId, bloquear: true });
  if (situacion.razon) throw new NotaDeVentaNoAdmitida(situacion.razon);
  const conceptos = await dependencias.conceptos.listar();
  if (!conceptos.some((c) => c.id === conceptoDeIngresoId)) throw new RecursoNoEncontrado('El concepto de ingreso');
  const montoCentavos = aCentavos(monto);
  const hoy = await dependencias.reloj.hoy(operador);
  const interes = await exigirInteres(dependencias, operador, { ...datos, situacion, hoy, montoCentavos });
  const tipoDte = tipoDeNotaDeVenta(clase, situacion.factura.tipoDte);
  const preparada = { situacion, tipoDte, montoCentavos, hoy };
  const revision = await ensayarEnElLibro(dependencias, operador, { ...datos, ...preparada });
  return { ...preparada, interes, revision };
}
