import type { AnulacionContable } from '../../../../core/contratos/planilla.contratos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type {
  ClaseDeDescuentoEnElEvento,
  DatosDelAbonoEnElEvento,
  DatosDelReintegroEnElEvento,
} from '../../../../core/contratos/planilla-descuentos.contratos.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import {
  AbonoAnuladoEnPlanilla,
  AbonoRegistradoEnPlanilla,
  ReintegroAnuladoEnPlanilla,
  ReintegroRegistradoEnPlanilla,
} from '../../../dominio/eventos-de-descuento.js';
import { PERMISO_PARA_VER_EMBARGOS, exigirReferenciaDeEmbargo } from '../../../dominio/referencia-de-embargo.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';

/** Lo que hace falta para informar un abono o un reintegro a Contabilidad. */
export interface DependenciasDeEventosDeAbonos {
  eventos: PublicadorEventos;
  consultas: Pick<ConsultasDeDescuentos, 'terceroDelTrabajador' | 'beneficiarioAcreditado'>;
  bancos: Pick<OrdenesABancos, 'cuentaDelMovimiento'>;
}

/** Lo común de un abono y un reintegro: el descuento de origen, el tercero de la persona y la cuenta del movimiento. */
async function datosComunes(
  dependencias: DependenciasDeEventosDeAbonos,
  datos: { operador: Operador; descuento: DescuentoDto; movimiento: AbonoRegistrado },
) {
  const { operador, descuento, movimiento } = datos;
  const terceroId = await dependencias.consultas.terceroDelTrabajador(descuento.trabajadorId);
  if (terceroId === null) throw new RecursoNoEncontrado('El trabajador');
  const { movimientoId } = movimiento;
  const cuentaBancariaId = movimientoId === null ? null : await dependencias.bancos.cuentaDelMovimiento(movimientoId);
  return {
    empresaId: operador.empresaId,
    descuentoId: descuento.id,
    movimientoDeDescuentoId: movimiento.id,
    clase: descuento.clase satisfies ClaseDeDescuentoEnElEvento,
    subtipo: descuento.subtipoDeDeuda,
    terceroId,
    fecha: movimiento.fecha,
    movimientoId,
    cuentaBancariaId,
    montoCentavos: movimiento.montoCentavos,
  };
}

function datosDelAbono(comunes: Awaited<ReturnType<typeof datosComunes>>, abono: AbonoRegistrado) {
  return { ...comunes, forma: abono.forma as DatosDelAbonoEnElEvento['forma'] };
}

/**
 * A quién se le acreditó lo retenido (quien tiene el haber, no el beneficiario de hoy) y, en un embargo, la reserva que
 * lo oculta a quien no vea embargos (P-14).
 */
async function destinoDeLoRetenido(
  { consultas }: DependenciasDeEventosDeAbonos,
  descuento: DescuentoDto,
): Promise<Pick<DatosDelReintegroEnElEvento, 'beneficiarioTerceroId' | 'reserva'>> {
  if (descuento.clase === 'anticipo' || descuento.clase === 'deuda_con_el_patrono') {
    return { beneficiarioTerceroId: null, reserva: null };
  }
  const reserva = esEmbargo(descuento.clase)
    ? { permiso: PERMISO_PARA_VER_EMBARGOS, referencia: exigirReferenciaDeEmbargo(descuento.orden?.referencia) }
    : null;
  const acreditado = await consultas.beneficiarioAcreditado(descuento.id);
  return { beneficiarioTerceroId: acreditado ?? descuento.beneficiarioTerceroId, reserva };
}

type Datos = { operador: Operador; descuento: DescuentoDto; movimiento: AbonoRegistrado };

/** Publica `planilla.abono_registrado` dentro de la transacción del abono. */
export async function publicarAbonoRegistrado(
  dependencias: DependenciasDeEventosDeAbonos,
  datos: Datos,
): Promise<void> {
  const comunes = await datosComunes(dependencias, datos);
  await dependencias.eventos.publicar([new AbonoRegistradoEnPlanilla(datosDelAbono(comunes, datos.movimiento))]);
}

/** Publica `planilla.abono_anulado`; `fechaDeAnulacion` es la de la reversa (la del inverso de Bancos si lo hubo). */
export async function publicarAbonoAnulado(
  dependencias: DependenciasDeEventosDeAbonos,
  datos: Datos & { fechaDeAnulacion: string },
): Promise<void> {
  const comunes = await datosComunes(dependencias, datos);
  const evento = { ...datosDelAbono(comunes, datos.movimiento), fechaDeAnulacion: datos.fechaDeAnulacion };
  await dependencias.eventos.publicar([new AbonoAnuladoEnPlanilla(evento)]);
}

async function datosDelReintegro(
  dependencias: DependenciasDeEventosDeAbonos,
  datos: Datos,
): Promise<DatosDelReintegroEnElEvento> {
  return {
    ...(await datosComunes(dependencias, datos)),
    forma: datos.movimiento.forma as DatosDelReintegroEnElEvento['forma'],
    ...(await destinoDeLoRetenido(dependencias, datos.descuento)),
  };
}

/** Publica `planilla.reintegro_registrado` dentro de la transacción del reintegro. */
export async function publicarReintegroRegistrado(
  dependencias: DependenciasDeEventosDeAbonos,
  datos: Datos,
): Promise<void> {
  const evento = await datosDelReintegro(dependencias, datos);
  await dependencias.eventos.publicar([new ReintegroRegistradoEnPlanilla(evento)]);
}

/** Publica `planilla.reintegro_anulado`. */
export async function publicarReintegroAnulado(
  dependencias: DependenciasDeEventosDeAbonos,
  datos: Datos & AnulacionContable,
): Promise<void> {
  const { fechaDeAnulacion, anulacionEnBancos } = datos;
  const evento = { ...(await datosDelReintegro(dependencias, datos)), fechaDeAnulacion, anulacionEnBancos };
  await dependencias.eventos.publicar([new ReintegroAnuladoEnPlanilla(evento)]);
}
