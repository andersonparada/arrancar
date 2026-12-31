import type { BandejaDeSalida } from '../../../../core/correo/aplicacion/bandeja-de-salida.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { Orden } from '../../../dominio/orden.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import { OrdenCambiada } from '../../errores.js';
import type { ProteccionDeLoFacturado } from '../facturas/proteger-lo-facturado.js';
import type { CatalogoDeCompras } from '../../puertos/catalogo-de-compras.js';
import type { ConsultasOrdenes } from '../../puertos/consultas-ordenes.js';
import type { RepositorioOrdenes } from '../../puertos/repositorio-ordenes.js';
import type { DatosParaEstimarCompras, MonedasDeLaOrden } from '../../puertos/vecinos.js';

export const RECURSO_DE_ORDENES = 'compras.ordenes';
export const CORRELATIVO_DE_ORDENES = 'compras.ordenes';

export interface DependenciasDeOrdenes {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  repositorio: RepositorioOrdenes;
  consultas: ConsultasOrdenes;
}

export interface DependenciasDeArmado extends DependenciasDeOrdenes {
  catalogo: CatalogoDeCompras;
  estimacion: DatosParaEstimarCompras;
  monedas: MonedasDeLaOrden;
  modulosActivos: ModulosActivosDeLaCuenta;
  reloj: Reloj;
}

export interface DependenciasDeEnvio extends DependenciasDeArmado {
  correlativos: Correlativos;
  /** El momento del envío; nunca lo escribe el usuario. */
  ahora: () => Date;
}

export interface DependenciasDeCorregir extends DependenciasDeArmado {
  /** La cola de correos: lo que dejó de valer no debe salir. */
  bandeja: Pick<BandejaDeSalida, 'cancelarPendientesDe'>;
  /** Lo que ya se autorizó o pagó no se deja cambiar por debajo. */
  loFacturado: ProteccionDeLoFacturado;
}

export async function cancelarCorreos(
  { bandeja }: Pick<DependenciasDeCorregir, 'bandeja'>,
  operador: Operador,
  { ordenId, motivo }: { ordenId: string; motivo: string },
): Promise<void> {
  await bandeja.cancelarPendientesDe(operador, { recurso: RECURSO_DE_ORDENES, registroId: ordenId }, motivo);
}

/** La orden, con candado. @throws RecursoNoEncontrado si no existe o no es visible. */
export async function ordenBloqueada({ repositorio }: DependenciasDeOrdenes, ordenId: string): Promise<Orden> {
  const orden = await repositorio.bloquear(ordenId);
  if (!orden) throw new RecursoNoEncontrado('La orden');
  return orden;
}

/** @throws OrdenCambiada si se escribió después de que se abrió. */
export function exigirRevisionVista(orden: Orden, revision: number): void {
  if (orden.instantanea().revision !== revision) throw new OrdenCambiada();
}

/** @throws RecursoNoEncontrado si no existe o no es visible. */
export async function ordenLeida(
  { consultas }: Pick<DependenciasDeOrdenes, 'consultas'>,
  ordenId: string,
): Promise<OrdenDto> {
  const orden = await consultas.obtener(ordenId);
  if (!orden) throw new RecursoNoEncontrado('La orden');
  return orden;
}
