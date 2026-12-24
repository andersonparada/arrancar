import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { costoDeMedios } from '../../../dominio/carga-laboral.js';
import { LaborDeCicloCerrado } from '../../../dominio/errores-de-labores.js';
import type { Labor } from '../../../dominio/labor.js';
import type {
  AuxiliarDeCostos,
  ConfiguracionDeJornales,
  ConsultasDeLabores,
  FechaDeInicioDeLaEmpresa,
  ReferenciasDeLabores,
  RepositorioDeLabores,
} from '../../puertos/labores.js';
import type { JornalesDePlanilla } from '../../puertos/labores-del-dia.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import { JornalesDevengados, JornalesAnulados } from '../../../dominio/eventos.js';

/** Lo que usan los casos de uso de las labores. */
export interface DependenciasDeLabores {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  repositorio: RepositorioDeLabores;
  consultas: ConsultasDeLabores;
  auxiliar: AuxiliarDeCostos;
  referencias: ReferenciasDeLabores;
  configuracion: ConfiguracionDeJornales;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
  jornales: JornalesDePlanilla;
}

/**
 * El ciclo, con su fila bloqueada, y abierto: las labores solo se registran y se anulan mientras el ciclo no esté
 * cerrado ni anulado. Todo caso de uso que escribe en el auxiliar bloquea el ciclo (§6.5).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws LaborDeCicloCerrado si está cerrado o anulado.
 */
export async function cicloAbiertoParaLabores(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  if (!ciclo.estaAbierto()) throw new LaborDeCicloCerrado();
  return ciclo;
}

/** Lo que dicen los eventos de jornales de una labor y su ciclo. */
export function datosDeEventoDeJornales(entrada: { empresaId: string; ciclo: Ciclo; labor: Labor; fecha: string }) {
  const { empresaId, ciclo, labor, fecha } = entrada;
  const { localidadId, cultivoId, clase } = ciclo.instantanea();
  const { id, costo, tarifaCentavos, mediosConIgss } = labor.instantanea();
  const { prestacionesCentavos, cuotasPatronalesCentavos } = costo;
  return {
    empresaId,
    localidadId,
    cicloId: ciclo.id.valor,
    cultivoId,
    claseDeCiclo: clase,
    fecha,
    laborId: id.valor,
    montoCentavos: costo.costoCentavos,
    jornalesSinIgssCentavos: costo.costoCentavos - costoDeMedios(mediosConIgss, tarifaCentavos ?? 0),
    prestacionesCentavos,
    cuotasPatronalesCentavos,
    cargaLaboralCentavos: prestacionesCentavos + cuotasPatronalesCentavos,
  };
}

/** Anuncia dentro de la unidad de trabajo que la labor devengó jornales; si se deshace, el evento tampoco queda. */
export function publicarDevengo(
  { publicadorDeEventos }: Pick<DependenciasDeLabores, 'publicadorDeEventos'>,
  datos: ReturnType<typeof datosDeEventoDeJornales>,
): Promise<void> {
  return publicadorDeEventos.publicar([new JornalesDevengados(datos)]);
}

/** Compensa el devengo publicado cuando se anula la labor. */
export function publicarAnulacion(
  { publicadorDeEventos }: Pick<DependenciasDeLabores, 'publicadorDeEventos'>,
  datos: ReturnType<typeof datosDeEventoDeJornales> & { anteriorAlInicio: boolean },
): Promise<void> {
  return publicadorDeEventos.publicar([new JornalesAnulados(datos)]);
}
