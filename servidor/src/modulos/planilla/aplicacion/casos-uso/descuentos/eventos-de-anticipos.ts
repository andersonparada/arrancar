import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDelAnticipoEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { FormaDePagoDeAnticipo } from '../../../dominio/datos-de-descuento.js';
import { AnticipoAnulado, AnticipoPagado } from '../../../dominio/eventos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import type { AnticipoPagadoPor } from './pagador-de-anticipos.js';

/** Lo que hace falta para informar un anticipo a Contabilidad: publicar, el tercero del trabajador y la cuenta del banco. */
export interface DependenciasDeEventosDeAnticipos {
  eventos: PublicadorEventos;
  consultas: Pick<ConsultasDeDescuentos, 'terceroDelTrabajador'>;
  bancos: Pick<OrdenesABancos, 'cuentaDelMovimiento'>;
}

type Pago = { fecha: string; forma: FormaDePagoDeAnticipo; movimientoId: string | null };

/** Los datos comunes de los tres eventos del anticipo: el tercero del trabajador (A4) y la cuenta del movimiento (A1). */
async function datosDelAnticipo(
  dependencias: DependenciasDeEventosDeAnticipos,
  datos: { operador: Operador; descuento: DescuentoDto; montoCentavos: number; pago: Pago },
): Promise<DatosDelAnticipoEnElEvento> {
  const { operador, descuento, montoCentavos, pago } = datos;
  const terceroId = await dependencias.consultas.terceroDelTrabajador(descuento.trabajadorId);
  if (terceroId === null) throw new RecursoNoEncontrado('El trabajador');
  const { movimientoId } = pago;
  const cuentaBancariaId = movimientoId === null ? null : await dependencias.bancos.cuentaDelMovimiento(movimientoId);
  return {
    empresaId: operador.empresaId,
    descuentoId: descuento.id,
    trabajadorId: descuento.trabajadorId,
    terceroId,
    fecha: pago.fecha,
    forma: pago.forma,
    movimientoId,
    cuentaBancariaId,
    montoCentavos,
  };
}

/** Publica `planilla.anticipo_pagado` dentro de la transacción del pago. */
export async function publicarAnticipoPagado(
  dependencias: DependenciasDeEventosDeAnticipos,
  datos: {
    operador: Operador;
    creado: DescuentoDto;
    pagado: AnticipoPagadoPor;
    montoCentavos: number;
    /** El retiro del que salió el efectivo. */
    retiroId?: string;
  },
): Promise<void> {
  const { operador, creado, pagado, montoCentavos, retiroId } = datos;
  const { fecha, forma, movimientoId } = pagado.pago;
  const evento = await datosDelAnticipo(dependencias, {
    operador,
    descuento: creado,
    montoCentavos,
    pago: { fecha, forma, movimientoId },
  });
  await dependencias.eventos.publicar([new AnticipoPagado(retiroId ? { ...evento, retiroId } : evento)]);
}

/**
 * Un anticipo que entró por el formulario o por Excel ya estaba entregado, sin Bancos: se informa como entregado en efectivo
 * sin banco, con la fecha de inicio del descuento como fecha de la entrega. Sin monto total no hay partida que armar.
 */
export async function publicarAnticipoYaEntregado(
  dependencias: DependenciasDeEventosDeAnticipos,
  datos: { operador: Operador; creado: DescuentoDto },
): Promise<void> {
  const { operador, creado } = datos;
  const montoCentavos = aCentavos(creado.montoTotal ?? '0');
  if (creado.clase !== 'anticipo' || montoCentavos <= 0) return;
  const pago = { fecha: creado.fechaDeInicio, forma: 'efectivo_sin_banco' as const, movimientoId: null };
  const evento = await datosDelAnticipo(dependencias, { operador, descuento: creado, montoCentavos, pago });
  await dependencias.eventos.publicar([new AnticipoPagado(evento)]);
}

/**
 * Publica `planilla.anticipo_anulado`: solo la reversión de un anticipo pagado por Bancos. Toda condonación sale por
 * `planilla.condonacion_registrada` (A1, `registrar-condonacion.ts`). Solo los anticipos informan; las deudas con el patrono no.
 */
export async function publicarAnticipoAnulado(
  dependencias: DependenciasDeEventosDeAnticipos,
  datos: {
    operador: Operador;
    antes: DescuentoDto;
    anulacion: { fechaDeAnulacion: string; tipo: 'reversion'; saldoCondonadoCentavos: number };
  },
): Promise<void> {
  const { operador, antes, anulacion } = datos;
  if (antes.clase !== 'anticipo') return;
  const pago = {
    fecha: antes.fechaDePago ?? antes.fechaDeInicio,
    forma: antes.formaDePago ?? ('efectivo_sin_banco' as const),
    movimientoId: antes.movimientoId,
  };
  const montoCentavos = aCentavos(antes.montoTotal ?? '0');
  const evento = await datosDelAnticipo(dependencias, { operador, descuento: antes, montoCentavos, pago });
  await dependencias.eventos.publicar([new AnticipoAnulado({ ...evento, ...anulacion })]);
}
