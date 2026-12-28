import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Traslado } from '../../../dominio/traslado.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';
import type { ConsultasInstalaciones } from '../../puertos/consultas-instalaciones.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasTraslados } from '../../puertos/consultas-traslados.js';
import type { MovimientosDelHato, RestitucionesDeTraslados } from '../../puertos/movimientos-del-hato.js';
import type { ParcelasDeGanaderia } from '../../puertos/parcelas-de-ganaderia.js';
import type { LocalidadesVisibles } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RetirosDeLotes } from '../../puertos/retiros-de-lotes.js';
import type { RepositorioRegistrosDiarios } from '../../puertos/repositorio-registros-diarios.js';
import type { RepositorioTraslados } from '../../puertos/repositorio-traslados.js';

/** La clave del consecutivo de los traslados de cada empresa. */
export const CORRELATIVO_DE_TRASLADOS = 'ganaderia.traslados';

/** Lo que usan los casos de uso de los traslados. */
export interface DependenciasDeTraslados {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioTraslados;
  consultas: ConsultasTraslados;
  movimientos: MovimientosDelHato;
  restituciones: RestitucionesDeTraslados;
  lotes: RepositorioLotes;
  /** Para decir en la auditoría qué instalación deja un lote que cambia de finca. */
  instalaciones: Pick<ConsultasInstalaciones, 'obtener'>;
  /** El libro de cabezas y su retiro de carne: para los lotes por cabezas. */
  libro: RepositorioMovimientosDeLote;
  retiros: RetirosDeLotes;
  /** Un lote no se traslada antes de su último registro diario, ni se devuelve si después hubo registros. */
  registros: Pick<RepositorioRegistrosDiarios, 'delLote'>;
  localidades: LocalidadesVisibles;
  parcelas: ParcelasDeGanaderia;
  /** Si la empresa pide el potrero de destino. */
  configuracion: Pick<ConfiguracionDeGanaderia, 'potreroObligatorio'>;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  /** Rechaza lo que cambie las existencias de una fecha ya cerrada (§3.11). */
  cierre: RevisorDelCierre;
}

/** @throws RecursoNoEncontrado si no existe o el operador no ve ninguna de sus dos fincas. */
export async function trasladoExistente(repositorio: RepositorioTraslados, id: string): Promise<Traslado> {
  const traslado = await repositorio.buscar(Identificador.desde(id));
  if (!traslado) throw new RecursoNoEncontrado('El traslado');
  return traslado;
}
