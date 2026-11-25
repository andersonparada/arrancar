import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisoDeInscripcion,
  type AvisoDeInscripcion,
  type UmbralesDeInscripcion,
} from '../../../dominio/aviso-de-inscripcion.js';
import { notasDeContrato } from '../../../dominio/notas-de-contrato.js';
import type { ContratoDto, FichaDeContratoDto } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

interface ParaElAviso {
  hoy: string;
  umbrales: UmbralesDeInscripcion;
}

/** Hoy y los umbrales de inscripción, que el aviso necesita. */
async function paraElAviso(
  dependencias: Pick<DependenciasDeContratos, 'configuracion' | 'reloj'>,
  operador: Operador,
): Promise<ParaElAviso> {
  return {
    hoy: await dependencias.reloj.hoy(operador),
    umbrales: await dependencias.configuracion.umbralesDeInscripcion(operador),
  };
}

/** Un contrato terminado o anulado no avisa nada. */
function avisoDelContrato(contrato: ContratoDto, contexto: ParaElAviso): AvisoDeInscripcion {
  return contrato.estado === 'vigente'
    ? avisoDeInscripcion(contrato, contexto)
    : { debeInscribirse: false, revisar: false, mensajes: [] };
}

/** A cada contrato de la lista, sus banderas de inscripción (el aviso se calcula, no se guarda). */
export async function conBanderasDeInscripcion(
  dependencias: Pick<DependenciasDeContratos, 'configuracion' | 'reloj'>,
  operador: Operador,
  contratos: ContratoDto[],
): Promise<ContratoDto[]> {
  const contexto = await paraElAviso(dependencias, operador);
  return contratos.map((contrato) => {
    const { debeInscribirse, revisar } = avisoDelContrato(contrato, contexto);
    return { ...contrato, debeInscribirse, revisarInscripcion: revisar };
  });
}

/**
 * La ficha del contrato: sus banderas y avisos de inscripción, otro contrato recibido vigente sobre la misma parcela y
 * las notas fijas.
 */
export async function fichaDelContrato(
  dependencias: DependenciasDeContratos,
  operador: Operador,
  contratoId: string,
): Promise<FichaDeContratoDto> {
  const dto = await dependencias.consultasDeContratos.obtener(contratoId);
  const contexto = await paraElAviso(dependencias, operador);
  const { debeInscribirse, revisar, mensajes } = avisoDelContrato(dto, contexto);
  const traslapes =
    dto.estado === 'vigente' && dto.lado === 'recibido' ? await avisosDeTraslape(dependencias, dto) : [];
  return {
    ...dto,
    debeInscribirse,
    revisarInscripcion: revisar,
    avisos: [...mensajes, ...traslapes],
    notas: notasDeContrato(dto),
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
