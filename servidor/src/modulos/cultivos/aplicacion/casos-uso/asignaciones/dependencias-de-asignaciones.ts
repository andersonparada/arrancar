import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { Asignacion } from '../../../dominio/asignacion.js';
import { AsignacionAnulada, CostoAsignado } from '../../../dominio/eventos.js';
import { RequiereBancos, RequiereLibroDeCompras } from '../../../dominio/errores-de-asignaciones.js';
import type { OrigenDeCompra } from '../../../dominio/asignacion.js';
import { SinPermisoDeCostos, SinPermisoDelOrigen } from '../../errores-de-costos.js';
import type { AccesoAlOrigen, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type {
  ConfiguracionDeAsignaciones,
  ConsultasDeAsignaciones,
  ConsultasPorAsignar,
  ContadorDeAsignaciones,
  FechaDeInicioContable,
  FechasAbiertas,
  OrigenesDeCosto,
  ReferenciasDeAsignaciones,
  RepositorioDeAsignaciones,
} from '../../puertos/asignaciones.js';
import type { AuxiliarDeCostos, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type { BolsaDeLaLocalidad } from '../../puertos/repartos.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de las asignaciones. */
export interface DependenciasDeAsignaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  repositorio: RepositorioDeAsignaciones;
  consultas: ConsultasDeAsignaciones;
  origenes: OrigenesDeCosto;
  porAsignar: ConsultasPorAsignar;
  contador: ContadorDeAsignaciones;
  fechas: FechasAbiertas;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
  fechaDeInicioContable: FechaDeInicioContable;
  configuracionDeAvisos: ConfiguracionDeAsignaciones;
  referencias: ReferenciasDeAsignaciones;
  /** La bolsa común: anular lo asignado a ella no puede dejarla en negativo (ya se repartió). */
  bolsa: BolsaDeLaLocalidad;
}

/** Asignar y ver asignaciones es dinero: además de la ruta, el caso de uso exige `cultivos.costos.ver` (S-2). */
export function exigirCostos(vista: Pick<VistaDeAsignaciones, 'verCostos'>): void {
  if (!vista.verCostos) throw new SinPermisoDeCostos();
}

/** Devengar renta en especie es mirar un contrato de Parcelas: exige su `.ver` y su módulo activo. */
export function exigirVerContratos(vista: Pick<VistaDeAsignaciones, 'contratos'>): void {
  if (vista.contratos !== 'permitido') throw new SinPermisoDelOrigen('Parcelas');
}

const NOMBRE_DEL_MODULO: Record<OrigenDeCompra, string> = {
  linea_de_compra: 'el Libro de compras',
  movimiento_bancario: 'Bancos',
};

/**
 * El operador puede asignar desde ese origen solo si el módulo dueño está activo en la cuenta y puede verlo.
 * @throws RequiereLibroDeCompras o RequiereBancos si el módulo está apagado.
 * @throws SinPermisoDelOrigen si no tiene el `.ver` del módulo dueño.
 */
export function exigirAccesoAlOrigen(vista: VistaDeAsignaciones, origen: OrigenDeCompra): void {
  const acceso: AccesoAlOrigen = origen === 'linea_de_compra' ? vista.libro : vista.bancos;
  if (acceso === 'modulo_apagado')
    throw origen === 'linea_de_compra' ? new RequiereLibroDeCompras() : new RequiereBancos();
  if (acceso === 'sin_permiso') throw new SinPermisoDelOrigen(NOMBRE_DEL_MODULO[origen]);
}

/** Lo que dicen los eventos de una asignación; el ciclo es nulo cuando va a la bolsa común. */
export function datosDeEventoDeAsignacion(entrada: { empresaId: string; ciclo: Ciclo | null; asignacion: Asignacion }) {
  const { empresaId, ciclo, asignacion } = entrada;
  const p = asignacion.instantanea();
  const propiedadesDelCiclo = ciclo?.instantanea();
  return {
    empresaId,
    localidadId: p.localidadId,
    cicloId: p.cicloId,
    cultivoId: propiedadesDelCiclo?.cultivoId ?? null,
    claseDeCiclo: propiedadesDelCiclo?.clase ?? null,
    fecha: p.fecha,
    origenDocumentoId: asignacion.origenDocumentoId,
    asignacionId: p.id.valor,
    origen: asignacion.origenDeCompra,
    conceptoDeGastoId: p.conceptoDeGastoId,
    conceptoBancarioId: p.conceptoBancarioId,
    aBolsa: asignacion.aBolsa,
    montoCentavos: p.montoCentavos,
    baseCentavos: p.montoCentavos - p.ivaNoAcreditableCentavos,
    ivaNoAcreditableCentavos: p.ivaNoAcreditableCentavos,
  };
}

/** Anuncia dentro de la unidad de trabajo que se asignó un costo; si se deshace, el evento tampoco queda. */
export function publicarAsignacion(
  { publicadorDeEventos }: Pick<DependenciasDeAsignaciones, 'publicadorDeEventos'>,
  datos: ReturnType<typeof datosDeEventoDeAsignacion>,
): Promise<void> {
  return publicadorDeEventos.publicar([new CostoAsignado(datos)]);
}

/** Compensa el costo asignado cuando se anula la asignación. */
export function publicarAnulacionDeAsignacion(
  { publicadorDeEventos }: Pick<DependenciasDeAsignaciones, 'publicadorDeEventos'>,
  datos: ReturnType<typeof datosDeEventoDeAsignacion>,
): Promise<void> {
  return publicadorDeEventos.publicar([new AsignacionAnulada(datos)]);
}
