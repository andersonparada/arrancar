import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type {
  ConsultasDeDeclaraciones,
  PoliticasDeDeclaraciones,
  RepositorioDeDeclaraciones,
  RepositorioDePagosDeIsr,
} from '../../puertos/puertos-de-declaraciones.js';
import type { RepositorioDeAjustesMinimos } from '../../puertos/puertos-de-la-cuota-minima.js';
import type { EstimadorDeLaCuotaMinima } from './estimador-de-la-cuota-minima.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';

/** Lo que usan los casos de uso de la declaración del IGSS y del pago del ISR retenido. */
export interface DependenciasDeDeclaraciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  periodos: PeriodosContables;
  eventos: PublicadorEventos;
  operaciones: RegistroDeOperaciones;
  declaraciones: RepositorioDeDeclaraciones;
  pagosDeIsr: RepositorioDePagosDeIsr;
  consultas: ConsultasDeDeclaraciones;
  bancos: OrdenesABancos;
  politicas: PoliticasDeDeclaraciones;
  estimador: EstimadorDeLaCuotaMinima;
  ajustes: RepositorioDeAjustesMinimos;
}

export const RECURSO_DE_DECLARACIONES = 'planilla.declaraciones';
export const RECURSO_DE_ISR = 'planilla.isr-retenido';

/** @throws RecursoNoEncontrado si no existe o es de otra empresa. */
export async function declaracionParaModificar(
  declaraciones: RepositorioDeDeclaraciones,
  id: string,
): Promise<DeclaracionDeIgss> {
  const declaracion = await declaraciones.bloquear(id);
  if (!declaracion) throw new RecursoNoEncontrado('La declaración');
  return declaracion;
}
