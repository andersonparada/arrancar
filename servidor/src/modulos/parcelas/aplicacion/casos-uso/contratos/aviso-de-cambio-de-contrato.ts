import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoQueQuedara } from '../../../../core/contratos/parcelas.contratos.js';
import type { Contrato } from '../../../dominio/contrato.js';
import { ultimoDiaDelContrato } from '../../../dominio/vigencia-de-contrato.js';
import type { ContratoDto, SolicitudDeTerminacion } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

interface CambioAvisado {
  contrato: Contrato;
  cambio: 'terminar' | 'editar';
  /** Las parcelas con que quedará el contrato. */
  parcelaIds: string[];
  nuevaUnidad?: ContratoQueQuedara['nuevaUnidad'];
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

interface EdicionAvisada {
  contrato: Contrato;
  parcelas: Array<{ parcelaId: string }>;
  /** El contrato como estaba antes de la edición. */
  anterior: ContratoDto;
  confirmarMismaUnidad: boolean;
}

/** La unidad con que quedará, solo si la edición cambia la unidad (de Inventarios o escrita) o la forma de la renta. */
function unidadPorComparar({ contrato, anterior, confirmarMismaUnidad }: EdicionAvisada) {
  const { formaDeRenta, unidadDeEspecie, unidadDeEspecieId } = contrato.instantanea();
  const igual =
    formaDeRenta === anterior.formaDeRenta &&
    unidadDeEspecie === anterior.unidadDeEspecie &&
    unidadDeEspecieId === anterior.unidadDeEspecieId;
  return igual ? null : { texto: unidadDeEspecie, id: unidadDeEspecieId, confirmada: confirmarMismaUnidad };
}

/**
 * Avisa que el contrato, ya corregido en memoria y sin guardar, se va a editar con esas parcelas.
 * @returns el motivo que queda en la auditoría cuando quien edita confirmó que la unidad es la misma; si no, nulo.
 */
export async function avisarEdicionDeContrato(
  dependencias: Pick<DependenciasDeContratos, 'avisos'>,
  operador: Operador,
  edicion: EdicionAvisada,
): Promise<string | null> {
  const { contrato, parcelas } = edicion;
  const nuevaUnidad = unidadPorComparar(edicion);
  await avisarCambioDeContrato(dependencias, operador, {
    contrato,
    cambio: 'editar',
    parcelaIds: parcelas.map(({ parcelaId }) => parcelaId),
    nuevaUnidad,
  });
  if (!nuevaUnidad?.confirmada) return null;
  const texto = nuevaUnidad.texto === null ? '' : ` («${nuevaUnidad.texto}»)`;
  return `Se confirmó que la unidad de la renta${texto} es la misma de lo ya devengado.`;
}

/**
 * Avisa que el contrato, ya con los cambios aplicados en memoria y sin guardar, se va a terminar o editar.
 * @throws ErrorEsperado de un módulo de rubro si no deja el cambio.
 */
function avisarCambioDeContrato(
  { avisos }: Pick<DependenciasDeContratos, 'avisos'>,
  operador: Operador,
  { contrato, cambio, parcelaIds, nuevaUnidad = null }: CambioAvisado,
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
      ultimoDia: ultimoDiaDelContrato(c),
      nuevaUnidad,
      parcelaIds,
    },
  });
}
