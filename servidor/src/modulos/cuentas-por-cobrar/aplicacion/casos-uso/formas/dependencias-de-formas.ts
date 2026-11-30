import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormaInvalida, type FormaDeVenta } from '../../../dominio/forma-de-venta.js';
import { CajaNoEncontrada } from '../../errores-de-numeracion.js';
import type { SolicitudDeForma } from '../../dto/forma-de-venta.dto.js';
import type { ConsultasFormas, ReferenciasDeForma, RepositorioFormas } from '../../puertos/puertos-de-formas.js';
import type { ConsultasNumeraciones, RepositorioNumeraciones } from '../../puertos/puertos-de-numeraciones.js';

/** Lo que usan los casos de uso de las formas de venta. */
export interface DependenciasDeFormas {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioFormas;
  consultas: ConsultasFormas;
  referencias: ReferenciasDeForma;
  numeraciones: RepositorioNumeraciones;
  consultasDeNumeraciones: ConsultasNumeraciones;
  auditoria: Auditoria;
}

/** Quién pide el cambio y con qué permisos: en una empresa inscrita, configurar una forma de control exige uno propio. */
export interface PermisosParaForma {
  puedeConfigurarControl: boolean;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function formaExistente(repositorio: RepositorioFormas, id: string): Promise<FormaDeVenta> {
  const forma = await repositorio.buscar(Identificador.desde(id));
  if (!forma) throw new RecursoNoEncontrado('La forma de venta');
  return forma;
}

/**
 * En una empresa inscrita (§3.9), crear o cambiar una forma sin FEL exige `formas.configurar-control` (VJ-P10): quien
 * configura no es quien vende. En una empresa sin NIT ni historial fiscal no hace falta.
 * @throws AccesoDenegado
 */
export async function exigirPermisoDeControl(
  referencias: ReferenciasDeForma,
  empresaId: string,
  { puedeConfigurarControl }: PermisosParaForma,
): Promise<void> {
  if (puedeConfigurarControl) return;
  if (await referencias.estaInscrita(empresaId)) {
    throw new AccesoDenegado('En una empresa inscrita, las formas de control las configura quien tiene ese permiso.');
  }
}

/**
 * Las cajas y los usuarios de la forma deben existir en la empresa; si no, sale un error claro y no el de una llave.
 * @throws CajaNoEncontrada o FormaInvalida.
 */
export async function verificarAlcanceDeForma(
  referencias: ReferenciasDeForma,
  empresaId: string,
  solicitud: SolicitudDeForma,
): Promise<void> {
  const cajas = solicitud.cajas.map((caja) => caja.cajaId);
  if (!(await referencias.cajasExisten(cajas))) throw new CajaNoEncontrada();
  if (!(await referencias.sonDeLaEmpresa(solicitud.usuarios, empresaId))) {
    throw new FormaInvalida('Algún usuario elegido no pertenece a la empresa.');
  }
}
