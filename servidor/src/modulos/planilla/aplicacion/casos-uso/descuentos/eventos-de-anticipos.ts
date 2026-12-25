import type { AnulacionContable } from '../../../../core/contratos/planilla.contratos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDelAnticipoEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { DineroDeLaCaja, FormaDePagoDeAnticipo } from '../../../dominio/datos-de-descuento.js';
import { AnticipoAnulado, AnticipoPagado } from '../../../dominio/eventos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import type { AnticipoPagadoPor } from './pagador-de-anticipos.js';

/** Lo que hace falta para informar un anticipo a Contabilidad: publicar, el tercero del trabajador y la cuenta del banco. */
export interface DependenciasDeEventosDeAnticipos {
  eventos: PublicadorEventos;
  consultas: Pick<ConsultasDeDescuentos, 'terceroDelTrabajador' | 'nombreDelTrabajador'>;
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
    /** Solo al corregir el anticipo de otra persona: la partida puede llevar otra fecha que la de la entrega. */
    fechaContable?: string;
    /** Solo al corregir: el anticipo anulado por error al que este reemplaza. */
    corrigeDescuentoId?: string;
  },
): Promise<void> {
  const { operador, creado, pagado, montoCentavos, retiroId, fechaContable, corrigeDescuentoId } = datos;
  const { fecha, forma, movimientoId } = pagado.pago;
  const evento = await datosDelAnticipo(dependencias, {
    operador,
    descuento: creado,
    montoCentavos,
    pago: { fecha: fechaContable ?? fecha, forma, movimientoId },
  });
  const correccion = fechaContable === undefined ? {} : { fechaDeEntrega: fecha };
  const delRetiro = retiroId ? { retiroId } : {};
  const corrige = corrigeDescuentoId ? { corrigeDescuentoId } : {};
  await dependencias.eventos.publicar([new AnticipoPagado({ ...evento, ...correccion, ...delRetiro, ...corrige })]);
}

/** El nombre viaja para que el pendiente de Contabilidad diga de quién es. */
async function nombreDe({ consultas }: DependenciasDeEventosDeAnticipos, { trabajadorId }: DescuentoDto) {
  const nombre = await consultas.nombreDelTrabajador(trabajadorId);
  return nombre ? { nombreDelTrabajador: nombre } : {};
}

/**
 * Publica `planilla.anticipo_anulado`: la reversión de un anticipo pagado por Bancos o de una entrega marcada por error. Toda condonación sale por
 * `planilla.condonacion_registrada` (A1, `registrar-condonacion.ts`). Solo los anticipos informan; las deudas con el patrono no.
 */
export async function publicarAnticipoAnulado(
  dependencias: DependenciasDeEventosDeAnticipos,
  datos: {
    operador: Operador;
    antes: DescuentoDto;
    anulacion: AnulacionContable & {
      tipo: 'reversion';
      saldoCondonadoCentavos: number;
      /** Solo al anular por error: lo que se respondió sobre la caja (§37.25, 5). */
      dineroDeLaCaja?: DineroDeLaCaja;
      /** El anticipo correcto, si el dinero salió a otra persona. */
      corregidoEnDescuentoId?: string;
      /** La entrega desde un retiro se marcó por error. */
      entregaDeshecha?: true;
    };
  },
): Promise<void> {
  const { operador, antes, anulacion } = datos;
  if (antes.clase !== 'anticipo') return;
  const forma = antes.formaDePago ?? ('efectivo_sin_banco' as const);
  const pago = { fecha: antes.fechaDePago ?? antes.fechaDeInicio, forma, movimientoId: antes.movimientoId };
  const montoCentavos = aCentavos(antes.montoTotal ?? '0');
  const evento = await datosDelAnticipo(dependencias, { operador, descuento: antes, montoCentavos, pago });
  const delTrabajador = anulacion.dineroDeLaCaja ? await nombreDe(dependencias, antes) : {};
  await dependencias.eventos.publicar([new AnticipoAnulado({ ...evento, ...anulacion, ...delTrabajador })]);
}
