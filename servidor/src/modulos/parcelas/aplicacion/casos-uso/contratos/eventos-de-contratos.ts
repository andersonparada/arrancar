import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CuotaDeRenta } from '../../../dominio/cuota-de-renta.js';
import type { Contrato } from '../../../dominio/contrato.js';
import type { ParcelaDelContrato } from '../../../dominio/datos-de-contrato.js';
import { ContratoAnulado, ContratoRegistrado, ContratoTerminado, CuotaMarcada } from '../../../dominio/eventos.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

type Publicador = Pick<DependenciasDeContratos, 'publicadorDeEventos'>;

/** Lo que acompaña al contrato en el evento: las parcelas que cubre y todas las cuotas de su calendario. */
interface ConLoDelContrato {
  parcelas: ParcelaDelContrato[];
  cuotas: CuotaDeRenta[];
}

function cuotaDelEvento(cuota: CuotaDeRenta) {
  const c = cuota.instantanea();
  return {
    cuotaId: c.id.valor,
    vencimiento: c.vencimiento,
    periodoDesde: c.periodoDesde,
    periodoHasta: c.periodoHasta,
    montoCentavos: c.monto === null ? null : aCentavos(c.monto),
    moneda: c.moneda,
    producto: c.producto,
    unidadDeEspecie: c.unidadDeEspecie,
    cantidad: c.cantidad,
  };
}

/** Anuncia el contrato registrado o editado dentro de la unidad de trabajo, con su calendario de rentas. */
export function publicarContratoRegistrado(
  dependencias: Publicador,
  contrato: Contrato,
  { parcelas, cuotas }: ConLoDelContrato,
): Promise<void> {
  const c = contrato.instantanea();
  const evento = new ContratoRegistrado({
    empresaId: c.empresaId.valor,
    localidadId: c.localidadId,
    fecha: c.fechaDeInicio,
    contratoId: contrato.id.valor,
    clase: c.clase,
    lado: c.lado,
    contraparteId: c.contraparteId,
    fechaDeInicio: c.fechaDeInicio,
    fechaDeFin: c.fechaDeFin,
    formaDeRenta: c.formaDeRenta,
    moneda: c.moneda,
    montoPorPeriodoCentavos: c.montoPorPeriodo === null ? null : aCentavos(c.montoPorPeriodo),
    parcelaIds: parcelas.map(({ parcelaId }) => parcelaId),
    cuotas: cuotas.map(cuotaDelEvento),
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}

/** Anuncia la terminación (la fecha es la de terminación). */
export function publicarContratoTerminado(
  dependencias: Publicador,
  contrato: Contrato,
  cuotasOmitidas: string[],
): Promise<void> {
  const c = contrato.instantanea();
  const evento = new ContratoTerminado({
    empresaId: c.empresaId.valor,
    localidadId: c.localidadId,
    fecha: c.fechaDeTerminacion ?? c.fechaDeInicio,
    contratoId: contrato.id.valor,
    cuotasOmitidas,
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}

/** Anuncia la anulación (la fecha es el día en que se anuló). */
export function publicarContratoAnulado(
  dependencias: Publicador,
  contrato: Contrato,
  { hoy, cuotasOmitidas }: { hoy: string; cuotasOmitidas: string[] },
): Promise<void> {
  const c = contrato.instantanea();
  const evento = new ContratoAnulado({
    empresaId: c.empresaId.valor,
    localidadId: c.localidadId,
    fecha: hoy,
    contratoId: contrato.id.valor,
    cuotasOmitidas,
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}

/** Anuncia que una cuota se marcó, se desmarcó o se omitió; `hoy` es el día del cambio. */
export function publicarCuotaMarcada(
  dependencias: Publicador,
  { cuota, contrato }: { cuota: CuotaDeRenta; contrato: { empresaId: string; localidadId: string } },
  hoy: string,
): Promise<void> {
  const c = cuota.instantanea();
  const evento = new CuotaMarcada({
    empresaId: contrato.empresaId,
    localidadId: contrato.localidadId,
    fecha: hoy,
    cuotaId: c.id.valor,
    contratoId: c.contratoId.valor,
    estado: c.estado,
    referencia: c.referencia,
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}
