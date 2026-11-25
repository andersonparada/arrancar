import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Contrato } from '../../../dominio/contrato.js';
import type { ParcelaDelContrato } from '../../../dominio/datos-de-contrato.js';
import { ContratoAnulado, ContratoRegistrado, ContratoTerminado } from '../../../dominio/eventos.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

type Publicador = Pick<DependenciasDeContratos, 'publicadorDeEventos'>;

/** Anuncia el contrato registrado o editado dentro de la unidad de trabajo; las cuotas llegan con el calendario de rentas. */
export function publicarContratoRegistrado(
  dependencias: Publicador,
  contrato: Contrato,
  parcelas: ParcelaDelContrato[],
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
    cuotas: [],
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}

/** Anuncia la terminación (la fecha es la de terminación). */
export function publicarContratoTerminado(dependencias: Publicador, contrato: Contrato): Promise<void> {
  const c = contrato.instantanea();
  const evento = new ContratoTerminado({
    empresaId: c.empresaId.valor,
    localidadId: c.localidadId,
    fecha: c.fechaDeTerminacion ?? c.fechaDeInicio,
    contratoId: contrato.id.valor,
    cuotasOmitidas: [],
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}

/** Anuncia la anulación (la fecha es el día en que se anuló). */
export function publicarContratoAnulado(dependencias: Publicador, contrato: Contrato, hoy: string): Promise<void> {
  const c = contrato.instantanea();
  const evento = new ContratoAnulado({
    empresaId: c.empresaId.valor,
    localidadId: c.localidadId,
    fecha: hoy,
    contratoId: contrato.id.valor,
    cuotasOmitidas: [],
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}
