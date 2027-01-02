import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { Venta } from '../../../dominio/venta.js';
import type { CandadoDeRespaldos } from '../../puertos/candado-de-respaldos.js';
import type { ConfiguracionDeVentas } from '../../puertos/configuracion-de-ventas.js';
import type { ConsultasBajas, ConsultasVentas, DocumentosDeRespaldo } from '../../puertos/consultas-de-salidas.js';
import type { DocumentosDeVenta } from '../../puertos/documentos-de-venta.js';
import type { PermisosDelOperadorEnGrupo } from '../../puertos/eventos-de-jornadas.js';
import type { LocalidadesVisibles, TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioBajas, RepositorioVentas } from '../../puertos/repositorio-de-salidas.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { SalidaPedidaDeLote } from '../bajas/salida-pedida-de-lote.js';
import type { SalidasDelHato } from '../bajas/salidas-del-hato.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';

/** La clave del consecutivo de las ventas de ganado de cada empresa. */
export const CORRELATIVO_DE_VENTAS = 'ganaderia.ventas';

/** Lo que usan los casos de uso de las ventas de ganado. */
export interface DependenciasDeVentas {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioVentas;
  candado: CandadoDeRespaldos;
  modulos: ModulosActivosDeLaCuenta;
  consultas: ConsultasVentas;
  /** Las bajas de la venta, para mostrarlas y anularlas. */
  bajas: ConsultasBajas;
  repositorioDeBajas: RepositorioBajas;
  /** Saca a cada animal del hato (y lo devuelve al anular), con su retiro de carne y su evento. */
  salidas: Pick<SalidasDelHato, 'registrar' | 'anular'>;
  animales: RepositorioAnimales;
  /** Saca las cabezas de los lotes por cabezas, y dice de qué finca es cada uno. */
  cabezas: Pick<SalidaPedidaDeLote, 'registrar'>;
  lotes: RepositorioLotes;
  /** El libro de los lotes, para reconocer el reintento de una venta de cabezas. */
  movimientos: RepositorioMovimientosDeLote;
  localidades: LocalidadesVisibles;
  terceros: TercerosDeLaCuenta;
  documentos: DocumentosDeRespaldo;
  documentosDeVenta: DocumentosDeVenta;
  configuracion: ConfiguracionDeVentas;
  permisos: PermisosDelOperadorEnGrupo;
  correlativos: Correlativos;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  /** Rechaza lo que cambie las existencias de una fecha ya cerrada (§3.11). */
  cierre: RevisorDelCierre;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function ventaExistente(repositorio: RepositorioVentas, id: string): Promise<Venta> {
  const venta = await repositorio.buscar(Identificador.desde(id));
  if (!venta) throw new RecursoNoEncontrado('La venta');
  return venta;
}
