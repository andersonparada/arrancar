import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { constanciaDeLaSolicitud } from './constancia-de-la-solicitud.js';
import { esEmbargo, NATURALEZA_DE_CLASE, type DatosDeDescuento } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import {
  AnticiposSinPermiso,
  ConceptoNoSirveParaElDescuento,
  EmbargoSinBeneficiario,
  EmbargosSinPermiso,
} from '../../../dominio/errores-de-descuento.js';
import { DescuentoSinBeneficiario } from '../../../dominio/errores-de-beneficiario.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import {
  esVisible,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos, RepositorioDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

/** Lo que usan los casos de uso de los descuentos programados. */
export interface DependenciasDeDescuentos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  descuentos: RepositorioDeDescuentos;
  consultas: ConsultasDeDescuentos;
}

export const RECURSO_DE_DESCUENTOS = 'planilla.descuentos';

/** @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
export async function descuentoExistente(
  repositorio: RepositorioDeDescuentos,
  id: string,
): Promise<DescuentoProgramado> {
  const descuento = await repositorio.buscar(Identificador.desde(id));
  if (!descuento) throw new RecursoNoEncontrado('El descuento');
  return descuento;
}

/** Como `descuentoExistente`, con la fila bloqueada hasta el final de la transacción. @throws RecursoNoEncontrado */
export async function descuentoBloqueado(
  repositorio: RepositorioDeDescuentos,
  id: string,
): Promise<DescuentoProgramado> {
  const descuento = await repositorio.bloquear(Identificador.desde(id));
  if (!descuento) throw new RecursoNoEncontrado('El descuento');
  return descuento;
}

/** Escribir un descuento mueve dinero de la persona (montos) y un embargo exige ver embargos. */
export function exigirPermisosDeEscritura(vista: VistaDeDescuentos, esDeEmbargo: boolean): void {
  if (!vista.verMontos) throw new MontosSinPermiso('Para registrar o cambiar descuentos necesita ver montos.');
  if (esDeEmbargo && !vista.verEmbargos) throw new EmbargosSinPermiso();
}

/**
 * Terminar o anular un descuento mueve dinero de la persona: pide ver montos; un embargo solo existe para quien ve embargos
 * (si no, no se le revela) y anular un anticipo ya pagado pide el permiso de pagar anticipos.
 * @throws MontosSinPermiso, RecursoNoEncontrado o AnticiposSinPermiso.
 */
export function exigirPermisosDeCierre(vista: VistaDeDescuentos, descuento: DescuentoDto, anula: boolean): void {
  exigirPermisosDeEscritura(vista, false);
  if (!esVisible(descuento, vista)) throw new RecursoNoEncontrado('El descuento');
  if (anula && descuento.formaDePago !== null && !vista.pagarAnticipos) throw new AnticiposSinPermiso();
}

/**
 * El concepto del descuento: el que se eligió, que debe ser de descuento, activo y de la naturaleza de la clase, o el de
 * sistema de la clase.
 * @throws ConceptoNoSirveParaElDescuento si no hay concepto que sirva.
 */
export async function conceptoDelDescuento(
  consultas: ConsultasDeDescuentos,
  datos: { clase: SolicitudDeDescuento['clase']; conceptoId?: string | null | undefined },
): Promise<string> {
  if (datos.conceptoId === null || datos.conceptoId === undefined) {
    const porClase = await consultas.conceptoDeLaClase(datos.clase);
    if (porClase === null) throw new ConceptoNoSirveParaElDescuento();
    return porClase;
  }
  const concepto = await consultas.concepto(datos.conceptoId);
  const sirve =
    concepto !== null &&
    concepto.tipo === 'descuento' &&
    concepto.activo &&
    concepto.naturaleza === NATURALEZA_DE_CLASE[datos.clase];
  if (!sirve) throw new ConceptoNoSirveParaElDescuento();
  return datos.conceptoId;
}

const centavosONulo = (texto: string | null | undefined): number | null =>
  texto === null || texto === undefined || texto.trim() === '' ? null : aCentavos(texto);

/**
 * Lo escrito en la solicitud como datos del dominio: dinero en centavos y lo que falta en `null`. Los períodos mínimos del
 * plan son la foto de la configuración al crear un anticipo; al corregir, el dominio conserva los que ya tenía.
 */
export function datosDeDescuento(
  solicitud: SolicitudDeDescuento,
  conceptoId: string,
  periodosMinimosDelPlan: number | null = null,
): DatosDeDescuento {
  return {
    ...datosDeEmbargo(solicitud),
    subtipoDeDeuda: solicitud.subtipoDeDeuda ?? null,
    constancia: constanciaDeLaSolicitud(solicitud),
    periodosMinimosDelPlan,
    trabajadorId: solicitud.trabajadorId,
    conceptoId,
    clase: solicitud.clase,
    forma: solicitud.forma,
    cuotaCentavos: centavosONulo(solicitud.cuota),
    porcentaje: solicitud.porcentaje ?? null,
    montoTotalCentavos: centavosONulo(solicitud.montoTotal),
    fechaDeInicio: solicitud.fechaDeInicio,
  };
}

/** Lo propio de los embargos y de las reglas de lo que alcanza el descuento. */
function datosDeEmbargo(solicitud: SolicitudDeDescuento) {
  return {
    juzgado: solicitud.juzgado ?? null,
    expediente: solicitud.expediente ?? null,
    fechaDeNotificacion: solicitud.fechaDeNotificacion ?? null,
    beneficiarioTerceroId: solicitud.beneficiarioTerceroId ?? null,
    alimentosAtrasadosDesde: solicitud.alimentosAtrasadosDesde ?? null,
    enLaLiquidacion: solicitud.enLaLiquidacion ?? null,
    montoEnLaLiquidacionCentavos: centavosONulo(solicitud.montoEnLaLiquidacion),
    ...queAlcanza(solicitud),
  };
}

/** Las marcas de autorización y de lo que alcanza la orden; apagadas si no se escribieron. */
function queAlcanza(solicitud: SolicitudDeDescuento) {
  return {
    autorizacionEscrita: solicitud.autorizacionEscrita ?? false,
    alcanzaAguinaldoYBono14: solicitud.alcanzaAguinaldoYBono14 ?? false,
    incluyeBonificacion: solicitud.incluyeBonificacion ?? false,
    alcanzaIndemnizacion: solicitud.alcanzaIndemnizacion ?? false,
  };
}

const PARA_UN_TERCERO = new Set(['prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario']);

/**
 * Lo que se retiene para un tercero, nuevo o corregido, dice quién lo recibe.
 * @throws EmbargoSinBeneficiario o DescuentoSinBeneficiario
 */
export function exigirBeneficiario(solicitud: SolicitudDeDescuento): void {
  if (solicitud.beneficiarioTerceroId) return;
  if (esEmbargo(solicitud.clase)) throw new EmbargoSinBeneficiario();
  if (PARA_UN_TERCERO.has(solicitud.clase)) throw new DescuentoSinBeneficiario();
}

export { esEmbargo };
