import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OrigenesDeContrasena } from '../../../../core/identidad/aplicacion/puertos/origen-de-las-contrasenas.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { EmbargosSinPermiso } from '../../../dominio/errores-de-descuento.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos, RepositorioDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type {
  ConsultasDeDevoluciones,
  ConsultasDeLaBandeja,
  ReglasDeSegundaPersona,
  RepositorioDeAutorizaciones,
  RepositorioDeResoluciones,
  UbicacionDeOrden,
} from '../../puertos/puertos-de-embargos.js';
import type { ConsultasDeLiberaciones } from '../../puertos/puertos-de-liberaciones.js';
import type { LectorDeRetenciones, PoliticasDeRetenciones } from '../../puertos/puertos-de-retenciones.js';
import type { RepositorioDeOrdenesDeEmbargo } from '../../puertos/puertos-de-ordenes.js';
import { RECURSO_DE_AUTORIZACIONES, type SolicitudesDeEmbargo } from './solicitudes-de-embargo.js';
import { descuentoExistente } from '../descuentos/dependencias-de-descuentos.js';

/** Lo que usan las resoluciones y las autorizaciones de los embargos. */
export interface DependenciasDeEmbargos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  descuentos: RepositorioDeDescuentos;
  consultas: ConsultasDeDescuentos;
  devoluciones: ConsultasDeDevoluciones;
  bandeja: ConsultasDeLaBandeja;
  reglas: ReglasDeSegundaPersona;
  resoluciones: RepositorioDeResoluciones;
  autorizaciones: RepositorioDeAutorizaciones;
  solicitudes: SolicitudesDeEmbargo;
  ordenes: RepositorioDeOrdenesDeEmbargo;
  contrasenas: OrigenesDeContrasena;
  liberaciones: ConsultasDeLiberaciones;
  retenciones: LectorDeRetenciones;
  politicas: PoliticasDeRetenciones;
  eventos: PublicadorEventos;
}

export { RECURSO_DE_AUTORIZACIONES };

/** Todo lo de un embargo pide ver embargos y, como mueve dinero, ver montos. */
export function exigirPermisosDeEmbargos(vista: VistaDeDescuentos): void {
  if (!vista.verEmbargos) throw new EmbargosSinPermiso();
  if (!vista.verMontos) throw new MontosSinPermiso('Para trabajar con lo retenido necesita ver montos.');
}

/** Dónde está la orden: sus resoluciones y autorizaciones lo copian. @throws RecursoNoEncontrado si no es un embargo. */
export async function ubicacionDeLaOrden(
  descuentos: RepositorioDeDescuentos,
  descuentoId: string,
): Promise<UbicacionDeOrden> {
  const { empresaId, clase, localidadId, grupoDePagoId } = (
    await descuentoExistente(descuentos, descuentoId)
  ).instantanea();
  if (!esEmbargo(clase)) throw new RecursoNoEncontrado('El embargo');
  return { empresaId: empresaId.valor, descuentoId, localidadId, grupoDePagoId };
}
