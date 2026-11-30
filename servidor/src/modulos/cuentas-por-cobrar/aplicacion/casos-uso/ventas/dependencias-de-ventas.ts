import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos, PoliticaDeReinicioAnual } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { AutorizacionesDeCaja, ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import type { ConsultasDeAccesosACajas, RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { RepositorioFormas } from '../../puertos/puertos-de-formas.js';
import type {
  ConsultasDeVentas,
  ConsultasParaVender,
  NumeracionesParaVender,
  RepositorioDeVentas,
} from '../../puertos/puertos-de-ventas.js';

/** El recurso con que se auditan y se publican las ventas. */
export const RECURSO_DE_VENTAS = 'cuentas-por-cobrar.ventas';

/** Lo que usan los casos de uso de las ventas. */
export interface DependenciasDeVentas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  publicadorDeEventos: PublicadorEventos;
  reloj: Reloj;
  /** La hora exacta de la venta: la pone el servidor (S-24). */
  ahora: () => Date;
  correlativos: Correlativos;
  reinicioAnual: PoliticaDeReinicioAnual;
  permisosDeUsuario: PermisosDeUsuario;
  controles: ConfiguracionDeControles;
  cajas: RepositorioDeCajas;
  formas: RepositorioFormas;
  ventas: RepositorioDeVentas;
  consultas: ConsultasDeVentas;
  paraVender: ConsultasParaVender;
  numeraciones: NumeracionesParaVender;
  autorizaciones: AutorizacionesDeCaja;
  /** Para volver a comprobar, al anular, que quien se autoaprobó de verdad era la única persona que podía autorizar. */
  autorizantes: ConsultasDeAutorizantes;
  accesos: ConsultasDeAccesosACajas;
}
