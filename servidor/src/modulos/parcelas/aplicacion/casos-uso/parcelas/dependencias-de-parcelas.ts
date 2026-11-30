import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  avisosDeMadreConUso,
  avisosDePorcionesDeLaParcela,
  avisosDePorcionesDelInmueble,
  type InmuebleConPorciones,
} from '../../../dominio/avisos-de-porciones.js';
import type { Parcela } from '../../../dominio/parcela.js';
import type { FichaDeParcelaDto } from '../../dto/parcela.dto.js';
import type { ConsultasParcelas } from '../../puertos/consultas-parcelas.js';
import type { ConfiguracionDeParcelas, AvisosDeParcela } from '../../puertos/configuracion-y-avisos.js';
import type { ConsultasMediciones, RepositorioMediciones } from '../../puertos/mediciones.js';
import type { ConsultasUsos, RepositorioUsos } from '../../puertos/usos.js';
import type { LigasDeInmuebles, RepositorioParcelas } from '../../puertos/repositorio-parcelas.js';

/** Lo que usan los casos de uso de las parcelas, sus mediciones y sus usos. */
export interface DependenciasDeParcelas {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioParcelas;
  consultas: ConsultasParcelas;
  ligas: LigasDeInmuebles;
  mediciones: RepositorioMediciones;
  consultasDeMediciones: ConsultasMediciones;
  usos: RepositorioUsos;
  consultasDeUsos: ConsultasUsos;
  configuracion: ConfiguracionDeParcelas;
  avisos: AvisosDeParcela;
  reloj: Reloj;
  auditoria: Auditoria;
  /** Para guardar y borrar los archivos de las mediciones y de los contratos (siempre del recurso de su dueño). */
  documentos: DocumentosProtegidos;
  /** Publica dentro de la unidad de trabajo: si la operación se deshace (un ensayo de importación), no queda nada. */
  publicadorDeEventos: PublicadorEventos;
}

/**
 * La parcela, con su fila bloqueada hasta el final de la transacción (todo caso de uso que la usa va a cambiarla o a
 * colgarle algo).
 * @throws RecursoNoEncontrado si no existe o el operador no la ve (empresa o localidad ajena).
 */
export async function parcelaExistente(
  repositorio: Pick<RepositorioParcelas, 'buscarBloqueando'>,
  id: string,
  nombre = 'La parcela',
): Promise<Parcela> {
  const parcela = await repositorio.buscarBloqueando(Identificador.desde(id));
  if (!parcela) throw new RecursoNoEncontrado(nombre);
  return parcela;
}

/** La parcela con sus mediciones y usos, los inmuebles que abarca, sus subparcelas activas y los avisos que no bloquean. */
export async function fichaDeParcela(
  dependencias: Pick<DependenciasDeParcelas, 'consultas' | 'consultasDeMediciones' | 'consultasDeUsos' | 'ligas'>,
  parcelaId: string,
): Promise<FichaDeParcelaDto> {
  const { consultas, consultasDeMediciones, consultasDeUsos, ligas } = dependencias;
  const parcela = await consultas.obtener(parcelaId);
  const ficha = {
    ...parcela,
    mediciones: await consultasDeMediciones.listar(parcelaId),
    usos: await consultasDeUsos.listar(parcelaId),
    inmuebles: await ligas.listar(parcelaId),
    hijasActivas: await consultas.contarHijasActivas(parcelaId),
  };
  const porciones = await ligas.porcionesPorInmueble(parcelaId);
  return { ...ficha, avisos: [...parcela.avisos, ...avisosDeLaFicha(ficha, porciones)] };
}

/** Los avisos de §3.1 y §4.2 que dependen de lo que cuelga de la parcela. */
function avisosDeLaFicha(
  ficha: Pick<FichaDeParcelaDto, 'superficieTotalM2' | 'usos' | 'inmuebles' | 'hijasActivas'>,
  porciones: InmuebleConPorciones[],
): string[] {
  return [
    ...avisosDePorcionesDelInmueble(porciones),
    ...avisosDePorcionesDeLaParcela({
      superficieTotalM2: ficha.superficieTotalM2,
      porciones: ficha.inmuebles.map(({ superficieM2 }) => superficieM2),
    }),
    ...avisosDeMadreConUso(
      ficha.hijasActivas,
      ficha.usos.some(({ hasta }) => hasta === null),
    ),
  ];
}
