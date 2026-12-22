import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReintegroSinMedio } from '../../../dominio/abonos/errores-de-abono.js';
import type { FormaDeAbono } from '../../../dominio/abonos/datos-de-abono.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { SolicitudDeReintegro } from '../../dto/reintegro.dto.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';

export interface PagoDelReintegro {
  forma: FormaDeAbono;
  movimientoId: string | null;
  novedadId: string | null;
}

interface Pedido {
  antes: DescuentoDto;
  solicitud: SolicitudDeReintegro;
  reintegroId: string;
  montoCentavos: number;
  fecha: string;
}

/**
 * Cómo sale el dinero del reintegro, según `planilla.descuentos.forma_de_reintegro`: con la siguiente planilla (una novedad
 * que no es salario) o por Bancos (nota de débito o cheque no negociable con el concepto `reintegro_a_trabajador`). Sin
 * Bancos activo, siempre con la planilla.
 */
export async function pagarElReintegro(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  pedido: Pedido,
): Promise<PagoDelReintegro> {
  const { bancos, politicas } = dependencias;
  const porBancos =
    (await bancos.estaActivo(operador)) && (await politicas.formaDeReintegro(operador)) === 'por_bancos';
  return porBancos ? porLosBancos(dependencias, operador, pedido) : conLaPlanilla(dependencias, operador, pedido);
}

async function conLaPlanilla(
  { novedadesDeDescuentos }: DependenciasDeReintegros,
  operador: Operador,
  { antes, reintegroId, montoCentavos }: Pedido,
): Promise<PagoDelReintegro> {
  const [novedadId] = await novedadesDeDescuentos.agregar(operador, {
    descuento: antes,
    documentoId: reintegroId,
    montoCentavos,
    conceptos: ['reintegro_de_descuento'],
  });
  return { forma: 'en_planilla', movimientoId: null, novedadId: novedadId! };
}

async function porLosBancos(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  pedido: Pedido,
): Promise<PagoDelReintegro> {
  const { forma } = pedido.solicitud;
  if (forma === undefined) throw new ReintegroSinMedio('Elija transferencia o cheque.', { campo: 'forma' });
  const orden = await ordenDelReintegro(dependencias, pedido);
  const movimientoId =
    forma === 'transferencia'
      ? await transferir(dependencias, operador, { pedido, orden })
      : await emitir(dependencias, operador, { pedido, orden });
  return { forma, movimientoId, novedadId: null };
}

async function ordenDelReintegro({ consultas }: DependenciasDeReintegros, pedido: Pedido) {
  const { antes, solicitud, reintegroId, montoCentavos, fecha } = pedido;
  const beneficiario = await consultas.nombreDelTrabajador(antes.trabajadorId);
  if (beneficiario === null) throw new RecursoNoEncontrado('El trabajador');
  return {
    documentoId: reintegroId,
    fecha,
    montoCentavos,
    beneficiario,
    conceptos: [{ claveDeSistema: 'reintegro_a_trabajador' as const, montoCentavos }],
    ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
  };
}

type Orden = Awaited<ReturnType<typeof ordenDelReintegro>>;

async function transferir(
  { bancos }: DependenciasDeReintegros,
  operador: Operador,
  { pedido, orden }: { pedido: Pedido; orden: Orden },
): Promise<string> {
  const { cuentaBancariaId } = pedido.solicitud;
  if (!cuentaBancariaId) {
    throw new ReintegroSinMedio('Elija la cuenta de la empresa de donde sale el reintegro.', {
      campo: 'cuentaBancariaId',
    });
  }
  return (await bancos.registrarNota(operador, { ...orden, tipo: 'debito', cuentaBancariaId })).movimientoId;
}

async function emitir(
  { bancos }: DependenciasDeReintegros,
  operador: Operador,
  { pedido, orden }: { pedido: Pedido; orden: Orden },
): Promise<string> {
  const { chequeraId, chequeId } = pedido.solicitud;
  if (!chequeraId) throw new ReintegroSinMedio('Elija la chequera del cheque.', { campo: 'chequeraId' });
  const cheque = await bancos.emitirCheque(operador, {
    ...orden,
    chequeraId,
    ...(chequeId ? { chequeId } : {}),
    noNegociable: true,
  });
  return cheque.movimientoId;
}
