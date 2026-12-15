import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Contrato } from '../../../dominio/contrato.js';
import type { SolicitudDeTerminacion } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

interface CambioAvisado {
  contrato: Contrato;
  cambio: 'terminar' | 'editar';
  /** Las parcelas con que quedará el contrato. */
  parcelaIds: string[];
}

/** El menor entre el fin pactado y la terminación anticipada; nulo si el contrato es indefinido. */
function ultimoDiaDe(fechaDeFin: string | null, fechaDeTerminacion: string | null): string | null {
  const fechas = [fechaDeFin, fechaDeTerminacion].filter((fecha): fecha is string => fecha !== null);
  return fechas.length === 0 ? null : fechas.sort()[0]!;
}

/**
 * Avisa a los módulos de rubro que un contrato vigente se va a anular. Cultivos rechaza si ya devengó su renta en
 * especie: su error deshace la anulación.
 * @throws ErrorEsperado de un módulo de rubro si no deja anularlo.
 */
export function avisarAnulacionDeContrato(
  { avisos }: Pick<DependenciasDeContratos, 'avisos'>,
  operador: Operador,
  contratoId: string,
): Promise<void> {
  return avisos.contratoPorCambiar(operador, { contratoId, cambio: 'anular', quedara: null });
}

/**
 * Termina el contrato en memoria (sin guardar) y avisa a los módulos de rubro; sus parcelas no cambian.
 * @throws ContratoNoVigente o ContratoInvalido si no se puede terminar.
 * @throws ErrorEsperado de un módulo de rubro si no deja la terminación.
 */
export function terminarYAvisar(
  dependencias: Pick<DependenciasDeContratos, 'avisos'>,
  operador: Operador,
  entrada: { contrato: Contrato; solicitud: SolicitudDeTerminacion; parcelas: Array<{ parcelaId: string }> },
): Promise<void> {
  const { contrato, solicitud, parcelas } = entrada;
  contrato.terminar({ fecha: solicitud.fecha, motivo: solicitud.motivo });
  return avisarCambioDeContrato(dependencias, operador, {
    contrato,
    cambio: 'terminar',
    parcelaIds: parcelas.map(({ parcelaId }) => parcelaId),
  });
}

/** Avisa que el contrato, ya corregido en memoria y sin guardar, se va a editar con esas parcelas. */
export function avisarEdicionDeContrato(
  dependencias: Pick<DependenciasDeContratos, 'avisos'>,
  operador: Operador,
  { contrato, parcelas }: { contrato: Contrato; parcelas: Array<{ parcelaId: string }> },
): Promise<void> {
  return avisarCambioDeContrato(dependencias, operador, {
    contrato,
    cambio: 'editar',
    parcelaIds: parcelas.map(({ parcelaId }) => parcelaId),
  });
}

/**
 * Avisa que el contrato, ya con los cambios aplicados en memoria y sin guardar, se va a terminar o editar.
 * @throws ErrorEsperado de un módulo de rubro si no deja el cambio.
 */
function avisarCambioDeContrato(
  { avisos }: Pick<DependenciasDeContratos, 'avisos'>,
  operador: Operador,
  { contrato, cambio, parcelaIds }: CambioAvisado,
): Promise<void> {
  const c = contrato.instantanea();
  return avisos.contratoPorCambiar(operador, {
    contratoId: contrato.id.valor,
    cambio,
    quedara: {
      clase: c.clase,
      formaDeRenta: c.formaDeRenta,
      periodicidad: c.periodicidad,
      cantidadPorPeriodo: c.cantidadPorPeriodo,
      fechaDeInicio: c.fechaDeInicio,
      ultimoDia: ultimoDiaDe(c.fechaDeFin, c.fechaDeTerminacion),
      parcelaIds,
    },
  });
}
