import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisoDeInscripcion,
  type AvisoDeInscripcion,
  type UmbralesDeInscripcion,
} from '../../../dominio/aviso-de-inscripcion.js';
import { notasDeContrato } from '../../../dominio/notas-de-contrato.js';
import type { ContratoDto, FichaDeContratoDto } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

/** Un contrato terminado o anulado no avisa nada. */
function avisoDelContrato(contrato: ContratoDto, umbrales: UmbralesDeInscripcion): AvisoDeInscripcion {
  return contrato.estado === 'vigente'
    ? avisoDeInscripcion(contrato, umbrales)
    : { debeInscribirse: false, mensajes: [] };
}

/** A cada contrato de la lista, sus banderas de inscripción (el aviso se calcula, no se guarda). */
export async function conBanderasDeInscripcion(
  dependencias: Pick<DependenciasDeContratos, 'configuracion'>,
  operador: Operador,
  contratos: ContratoDto[],
): Promise<ContratoDto[]> {
  const umbrales = await dependencias.configuracion.umbralesDeInscripcion(operador);
  return contratos.map((contrato) => {
    const { debeInscribirse } = avisoDelContrato(contrato, umbrales);
    return { ...contrato, debeInscribirse };
  });
}

/**
 * La ficha del contrato: sus banderas y avisos de inscripción, otro contrato recibido vigente sobre la misma parcela,
 * las notas fijas y el calendario de rentas.
 */
export async function fichaDelContrato(
  dependencias: DependenciasDeContratos,
  operador: Operador,
  contratoId: string,
): Promise<FichaDeContratoDto> {
  const dto = await dependencias.consultasDeContratos.obtener(contratoId);
  const umbrales = await dependencias.configuracion.umbralesDeInscripcion(operador);
  const { debeInscribirse, mensajes } = avisoDelContrato(dto, umbrales);
  const traslapes =
    dto.estado === 'vigente' && dto.lado === 'recibido' ? await avisosDeTraslape(dependencias, dto) : [];
  return {
    ...dto,
    debeInscribirse,
    avisos: [...mensajes, ...traslapes],
    notas: notasDeContrato(dto),
    cuotas: await dependencias.consultasDeCuotas.delContrato(contratoId),
  };
}

async function avisosDeTraslape(dependencias: DependenciasDeContratos, contrato: ContratoDto): Promise<string[]> {
  const otros = await dependencias.consultasDeContratos.recibidosQueTraslapan({
    contratoId: contrato.id,
    parcelaIds: contrato.parcelas.map(({ parcelaId }) => parcelaId),
    desde: contrato.fechaDeInicio,
    hasta: contrato.fechaDeFin,
  });
  return otros.map(
    ({ numero, parcelaCodigo }) =>
      `La parcela ${parcelaCodigo} ya está en el contrato recibido ${numero}, vigente en las mismas fechas: revise que no se dupliquen.`,
  );
}
