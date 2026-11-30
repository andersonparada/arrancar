import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { FechaDeInicioSinRegistrar } from '../../../dominio/errores-de-saldos-iniciales.js';
import type { ChequeAnulado } from '../../../dominio/decision-de-cheque-anulado.js';
import { ChequeDeAperturaYaDecidido } from '../../errores-de-cheques-anulados.js';
import type {
  BandejaDeBancos,
  CargosDeChequeAnulado,
  PagoSustitutoEnBancos,
  ProveedoresDeLaBandeja,
  RepositorioDeDecisiones,
} from '../../puertos/puertos-de-cheques-anulados.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeAplicaciones, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

/** Todo lo que usan los casos de uso de la bandeja de cheques de apertura anulados. */
export interface DependenciasDeLaBandeja {
  unidadDeTrabajo: UnidadDeTrabajo;
  bancos: BandejaDeBancos;
  decisiones: RepositorioDeDecisiones;
  proveedores: ProveedoresDeLaBandeja;
  cargos: CargosDeChequeAnulado;
  documentos: RepositorioDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  consultas: ConsultasDeDocumentos;
  pagoSustituto: PagoSustitutoEnBancos;
  cargaInicial: CargaInicial;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
}

/** El recurso con que se audita y con que se nombran los permisos. */
export const RECURSO_DE_LA_BANDEJA = 'cuentas-por-pagar.cheques-de-apertura-anulados';

/**
 * Bloquea el cheque y exige que esté pendiente: anulado con inverso y sin decisión vigente.
 * @throws RecursoNoEncontrado, ChequeDeAperturaYaDecidido
 */
export async function bloquearChequePendiente(
  { bancos, decisiones }: Pick<DependenciasDeLaBandeja, 'bancos' | 'decisiones'>,
  movimientoId: string,
): Promise<ChequeAnulado> {
  const cheque = await bancos.bloquearCheque(movimientoId);
  if (!cheque) throw new RecursoNoEncontrado('El cheque de apertura anulado');
  if (await decisiones.vigenteDelCheque(movimientoId)) throw new ChequeDeAperturaYaDecidido();
  return cheque;
}

/** El primer día de operaciones de la empresa (el día siguiente al corte). @throws FechaDeInicioSinRegistrar */
export async function inicioDeOperaciones(cargaInicial: CargaInicial, operador: Operador): Promise<string> {
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  if (fechaDeInicio === null) throw new FechaDeInicioSinRegistrar();
  return fechaDeInicio;
}

/** Lo que toda decisión sabe del cheque: él y su inverso. */
export const datosDelCheque = ({ movimientoId, inversoId }: ChequeAnulado) => ({ movimientoId, inversoId });
