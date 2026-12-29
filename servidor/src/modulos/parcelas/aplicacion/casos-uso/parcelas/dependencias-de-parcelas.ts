import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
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
import type { RepositorioDibujos } from '../../puertos/dibujos.js';
import type { ConsultasUsos, RepositorioUsos } from '../../puertos/usos.js';
import type { LigasDeInmuebles, RepositorioParcelas } from '../../puertos/repositorio-parcelas.js';
import type { LecturaDelArbolDeSuperficie } from '../../puertos/superficie-cultivable.js';
import { superficieDeLaFinca } from '../../superficie-cultivable-de-la-finca.js';

/** Lo que usan los casos de uso de las parcelas, sus mediciones y sus usos. */
export interface DependenciasDeParcelas {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioParcelas;
  consultas: ConsultasParcelas;
  ligas: LigasDeInmuebles;
  mediciones: RepositorioMediciones;
  consultasDeMediciones: ConsultasMediciones;
  dibujos: RepositorioDibujos;
  usos: RepositorioUsos;
  consultasDeUsos: ConsultasUsos;
  arbolDeSuperficie: LecturaDelArbolDeSuperficie;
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
  dependencias: DependenciasDeParcelas,
  operador: Operador,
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
  // Sin divisiones no hay nada que comparar: importar parcelas no relee la finca entera en cada fila.
  const deDivisiones = ficha.hijasActivas > 0 ? await avisosDeSusDivisiones(dependencias, operador, parcela) : [];
  return { ...ficha, avisos: [...parcela.avisos, ...avisosDeLaFicha(ficha, porciones), ...deDivisiones] };
}

/** El aviso de que sus divisiones, con las medidas de hoy, miden más que ella. */
async function avisosDeSusDivisiones(
  dependencias: DependenciasDeParcelas,
  operador: Operador,
  { id, localidadId }: { id: string; localidadId: string },
): Promise<string[]> {
  const fecha = await dependencias.reloj.hoy(operador);
  const { avisos } = await superficieDeLaFinca(dependencias, operador, { localidadId, fecha });
  return avisos.filter((aviso) => aviso.madreId === id).map(({ mensaje }) => mensaje);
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
