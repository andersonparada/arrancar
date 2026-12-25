import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RepartoAnulado, RepartoRegistrado } from '../../../dominio/eventos.js';
import type { Reparto } from '../../../dominio/reparto.js';
import type {
  BolsaDeLaLocalidad,
  CiclosParaRepartir,
  ConfiguracionDeReparto,
  ConsultasDeRepartos,
  JornalesRepetidos,
  RepositorioDeRepartos,
  SuperficieUtilDeLaFinca,
} from '../../puertos/repartos.js';
import type { FechasAbiertas, ReferenciasDeAsignaciones } from '../../puertos/asignaciones.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de los repartos. */
export interface DependenciasDeRepartos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  repositorio: RepositorioDeRepartos;
  consultas: ConsultasDeRepartos;
  bolsa: BolsaDeLaLocalidad;
  jornalesRepetidos: JornalesRepetidos;
  ciclosParaRepartir: CiclosParaRepartir;
  superficie: SuperficieUtilDeLaFinca;
  configuracion: ConfiguracionDeReparto;
  fechas: FechasAbiertas;
  referencias: ReferenciasDeAsignaciones;
}

/** Lo que dicen los eventos de un reparto: cada ciclo con su cultivo y clase, y lo no absorbido. */
export function datosDeEventoDeReparto(entrada: { empresaId: string; reparto: Reparto; ciclos: Ciclo[] }) {
  const { empresaId, reparto, ciclos } = entrada;
  const p = reparto.instantanea();
  const deCiclos = new Map(ciclos.map((ciclo) => [ciclo.id.valor, ciclo.instantanea()]));
  return {
    empresaId,
    localidadId: p.localidadId,
    repartoId: p.id.valor,
    mes: p.mes,
    fecha: p.fecha,
    deCierre: p.deCierre,
    noAbsorbidoCentavos: p.montoNoAbsorbidoCentavos,
    lineas: p.lineas.map((linea) => ({
      cicloId: linea.cicloId,
      cultivoId: deCiclos.get(linea.cicloId)?.cultivoId ?? '',
      claseDeCiclo: deCiclos.get(linea.cicloId)?.clase ?? '',
      montoCentavos: linea.montoCentavos,
    })),
  };
}

type DatosDeEvento = ReturnType<typeof datosDeEventoDeReparto>;

/** Anuncia dentro de la unidad de trabajo que se repartió la bolsa; si se deshace, el evento tampoco queda. */
export function publicarReparto({ publicadorDeEventos }: DependenciasDeRepartos, datos: DatosDeEvento): Promise<void> {
  return publicadorDeEventos.publicar([new RepartoRegistrado(datos)]);
}

/** Compensa el reparto cuando se anula. */
export function publicarAnulacionDeReparto(
  { publicadorDeEventos }: DependenciasDeRepartos,
  datos: DatosDeEvento,
): Promise<void> {
  return publicadorDeEventos.publicar([new RepartoAnulado(datos)]);
}
