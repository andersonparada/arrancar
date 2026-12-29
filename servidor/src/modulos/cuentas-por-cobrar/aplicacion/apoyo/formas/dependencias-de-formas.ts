import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormaInvalida, type FormaDeVenta, type FormaEnCaja } from '../../../dominio/forma-de-venta.js';
import { CajaNoEncontrada } from '../../errores-de-numeracion.js';
import type { SolicitudDeForma } from '../../dto/forma-de-venta.dto.js';
import type { ConsultasFormas, ReferenciasDeForma, RepositorioFormas } from '../../puertos/puertos-de-formas.js';
import type { ConsultasNumeraciones, RepositorioNumeraciones } from '../../puertos/puertos-de-numeraciones.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que usan los casos de uso de las formas de venta. */
export interface DependenciasDeFormas {
  guardia: GuardiaDeFunciones;
  repositorio: RepositorioFormas;
  consultas: ConsultasFormas;
  referencias: ReferenciasDeForma;
  numeraciones: RepositorioNumeraciones;
  consultasDeNumeraciones: ConsultasNumeraciones;
  auditoria: Auditoria;
}

/** Las cajas y los usuarios que pide una forma, de control o con certificador. */
export type AlcanceDeForma = Pick<SolicitudDeForma, 'cajas' | 'usuarios'>;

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
  referencias: Pick<ReferenciasDeForma, 'cajasExisten' | 'sonDeLaEmpresa'>,
  empresaId: string,
  solicitud: AlcanceDeForma,
): Promise<void> {
  const cajas = solicitud.cajas.map((caja) => caja.cajaId);
  if (!(await referencias.cajasExisten(cajas))) throw new CajaNoEncontrada();
  if (!(await referencias.sonDeLaEmpresa(solicitud.usuarios, empresaId))) {
    throw new FormaInvalida('Algún usuario elegido no pertenece a la empresa.');
  }
}

/**
 * Al cambiar una forma, las cajas que quien edita no ve (§25.9) no se tocan: si no llegan se conservan tal como estaban,
 * y no se puede ponerlas, quitarlas ni cambiarles la predeterminada. Devuelve la solicitud con esas cajas ya puestas.
 * @throws CajaNoEncontrada si intenta cambiar una caja que no ve; FormaInvalida si algún usuario no es de la empresa.
 */
export async function alcanceDeFormaAlCambiar<S extends AlcanceDeForma>(
  referencias: Pick<ReferenciasDeForma, 'cajasVisibles' | 'sonDeLaEmpresa'>,
  empresaId: string,
  { cajasDeAntes, solicitud }: { cajasDeAntes: readonly FormaEnCaja[]; solicitud: S },
): Promise<S> {
  const visibles = new Set(await referencias.cajasVisibles([...cajasDeAntes, ...solicitud.cajas].map((c) => c.cajaId)));
  const ocultasAntes = cajasDeAntes.filter((caja) => !visibles.has(caja.cajaId));
  const sinCambio = (caja: FormaEnCaja) =>
    ocultasAntes.some((o) => o.cajaId === caja.cajaId && o.predeterminada === caja.predeterminada);
  if (solicitud.cajas.some((caja) => !visibles.has(caja.cajaId) && !sinCambio(caja))) throw new CajaNoEncontrada();
  const enviadas = new Set(solicitud.cajas.map((caja) => caja.cajaId));
  const conservadas = ocultasAntes.filter((caja) => !enviadas.has(caja.cajaId));
  if (!(await referencias.sonDeLaEmpresa(solicitud.usuarios, empresaId))) {
    throw new FormaInvalida('Algún usuario elegido no pertenece a la empresa.');
  }
  return { ...solicitud, cajas: [...solicitud.cajas, ...conservadas] };
}

/**
 * Poner o quitar «todas las cajas» a una forma afecta también a las cajas que quien edita no ve (§25.9): solo lo cambia
 * quien ve todas las cajas (`cajas.ver-todas`).
 * @throws AccesoDenegado
 */
export function exigirVerTodasParaCambiarElAlcanceGeneral(
  operador: Operador,
  {
    anterior,
    solicitud,
  }: { anterior: { aplicaATodasLasCajas: boolean }; solicitud: { aplicaATodasLasCajas: boolean } },
): void {
  if (anterior.aplicaATodasLasCajas === solicitud.aplicaATodasLasCajas) return;
  if (operador.recursosAlcanceTotal?.includes('cuentas-por-cobrar.cajas')) return;
  throw new AccesoDenegado('Cambiar «todas las cajas» afecta a cajas que no ve: hace falta ver todas las cajas.');
}
