import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  LocalidadSinDepartamentoAlAprobar,
  MotivoDiasSinAnotarRequerido,
  MotivoSinIgssRequerido,
} from '../../../dominio/errores-de-planilla.js';
import {
  MotivoDeDatosIncompletosRequerido,
  MotivoDePrestacionDeMasRequerido,
} from '../../../dominio/errores-de-prestacion.js';
import type { PrestacionDeMas } from '../../prestaciones-de-mas.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { SolicitudDeAprobacionDto } from '../../dto/recibo.dto.js';
import type { PoliticaDeAprobacionLeida } from '../../puertos/puertos-de-calculo.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';
import { datosIncompletosDe } from './revision-de-datos-incompletos.js';
import { exigirAsuetoPorVenir } from './asueto-por-venir-al-aprobar.js';
import { exigirPromedioDeComisiones } from './revision-de-comisiones.js';
import { personasSinIgssDe } from './revision-sin-igss.js';

/** El salario mínimo es de ley: sin saber cuál toca, no se aprueba. @throws LocalidadSinDepartamentoAlAprobar */
async function exigirLocalidadesConDepartamento(
  { aprobacion }: Pick<DependenciasDeCalculo, 'aprobacion'>,
  planillaId: string,
): Promise<void> {
  const sinDepartamento = await aprobacion.localidadesSinDepartamento(planillaId);
  if (sinDepartamento.length > 0) throw new LocalidadSinDepartamentoAlAprobar(sinDepartamento);
}

interface RevisionPorAprobar {
  planilla: Readonly<PropiedadesDePlanilla>;
  politica: PoliticaDeAprobacionLeida;
  /** De aquí salen los motivos escritos al aprobar. */
  solicitud: SolicitudDeAprobacionDto;
}

/**
 * Con días sin anotar pide un solo motivo para toda la planilla, si la empresa lo exige. La lista queda siempre en la
 * auditoría, con el tipo de pago de cada quien y el motivo; quien aprueba es quien registra la entrada.
 * @throws MotivoDiasSinAnotarRequerido
 */
async function exigirMotivoDeDiasSinAnotar(
  { revision, auditoria }: Pick<DependenciasDeCalculo, 'revision' | 'auditoria'>,
  operador: Operador,
  { planilla, politica, solicitud }: RevisionPorAprobar,
): Promise<void> {
  const dias = await revision.diasSinAnotar(operador, planilla, politica.semanasDeFinDeSemana);
  if (dias.personas.length === 0) return;
  const escrito = motivoValido(solicitud.motivoDiasSinAnotar);
  if (escrito === null && politica.exigirMotivoDiasSinAnotar) throw new MotivoDiasSinAnotarRequerido();
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { diasSinAnotar: dias, motivo: escrito },
  });
}

/**
 * Con personas sin afiliar al IGSS pide un solo motivo por planilla, si la empresa lo exige; no se copia el de la
 * anterior. La lista queda siempre en la auditoría, con quién tiene DPI y el motivo.
 * @throws MotivoSinIgssRequerido
 */
async function exigirMotivoSinIgss(
  dependencias: Pick<DependenciasDeCalculo, 'aprobacion' | 'auditoria'>,
  { planilla, politica, solicitud }: RevisionPorAprobar,
): Promise<void> {
  const personas = await personasSinIgssDe(dependencias, planilla);
  if (personas.length === 0) return;
  const escrito = motivoValido(solicitud.motivoSinIgss);
  if (escrito === null && politica.exigirMotivoSinIgss) throw new MotivoSinIgssRequerido();
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { sinIgss: personas, motivo: escrito },
  });
}

/** Las cifras de un exceso como se leen en la auditoría. */
const enQuetzales = ({ corresponde, pagado, ...exceso }: PrestacionDeMas) => ({
  ...exceso,
  corresponde: corresponde === null ? null : deCentavos(corresponde),
  pagado: deCentavos(pagado),
});

const enElMensaje = ({ nombre, corresponde, pagado }: PrestacionDeMas): string =>
  corresponde === null
    ? `${nombre}: Q${deCentavos(pagado)}, con pagos anteriores del período y sin con qué calcular lo que corresponde`
    : `${nombre}: Q${deCentavos(pagado)} de Q${deCentavos(corresponde)}`;

/**
 * Con aguinaldo o Bono 14 pagados por encima de lo que corresponde (también a mano contra a mano) pide un solo motivo, si
 * la empresa lo exige y el exceso pasa de la tolerancia; el mensaje nombra solo esos. La lista entera queda siempre en la
 * auditoría con sus cifras, la marca de tolerado y el motivo.
 * @throws MotivoDePrestacionDeMasRequerido
 */
async function exigirMotivoDePrestacionDeMas(
  { prestacionesDeMas, auditoria }: Pick<DependenciasDeCalculo, 'prestacionesDeMas' | 'auditoria'>,
  operador: Operador,
  { planilla, politica, solicitud }: RevisionPorAprobar,
): Promise<void> {
  const excesos = await prestacionesDeMas.de(operador, planilla);
  if (excesos.length === 0) return;
  const escrito = motivoValido(solicitud.motivoPrestacionDeMas);
  const porExplicar = excesos.filter(({ tolerada }) => !tolerada);
  if (escrito === null && politica.exigirMotivoPrestacionDeMas && porExplicar.length > 0) {
    throw new MotivoDePrestacionDeMasRequerido(porExplicar.map(enElMensaje));
  }
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { prestacionesDeMas: excesos.map(enQuetzales), motivo: escrito },
  });
}

/**
 * Con personas calculadas con datos incompletos pide un solo motivo por planilla, si la empresa lo exige. Nadie queda
 * fuera: lo que falte se paga en un complemento. La lista queda siempre en la auditoría con el motivo.
 * @throws MotivoDeDatosIncompletosRequerido
 */
async function exigirMotivoDeDatosIncompletos(
  dependencias: Pick<DependenciasDeCalculo, 'consultasDeRecibos' | 'auditoria'>,
  { planilla, politica, solicitud }: RevisionPorAprobar,
): Promise<void> {
  const personas = await datosIncompletosDe(dependencias, planilla);
  if (personas.length === 0) return;
  const escrito = motivoValido(solicitud.motivoDatosIncompletos);
  if (escrito === null && politica.exigirMotivoDatosIncompletos) {
    throw new MotivoDeDatosIncompletosRequerido(personas.map(({ nombre }) => nombre));
  }
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { datosIncompletos: personas, motivo: escrito },
  });
}

/** Lo que la revisión necesita para aprobar. */
type DependenciasDeLaRevision = Pick<
  DependenciasDeCalculo,
  'aprobacion' | 'revision' | 'auditoria' | 'prestacionesDeMas' | 'consultasDeRecibos' | 'asuetos' | 'reloj'
>;

/**
 * Lo que la revisión detiene al aprobar: un lugar sin departamento, días sin anotar o personas sin IGSS o una prestación de más sin su
 * motivo.
 * @throws AsuetoPorVenirEnLaPlanilla, MotivoDeAsuetoPorVenirRequerido, LocalidadSinDepartamentoAlAprobar, MotivoDiasSinAnotarRequerido, MotivoSinIgssRequerido o
 * MotivoDePrestacionDeMasRequerido.
 */
export async function exigirLaRevision(
  dependencias: DependenciasDeLaRevision,
  operador: Operador,
  datos: RevisionPorAprobar,
): Promise<void> {
  await exigirLocalidadesConDepartamento(dependencias, datos.planilla.id.valor);
  await exigirMotivoDeDiasSinAnotar(dependencias, operador, datos);
  await exigirMotivoSinIgss(dependencias, datos);
  await exigirMotivoDePrestacionDeMas(dependencias, operador, datos);
  await exigirMotivoDeDatosIncompletos(dependencias, datos);
  await exigirAsuetoPorVenir(dependencias, operador, datos);
  await exigirPromedioDeComisiones(dependencias, datos);
}
