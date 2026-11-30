import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AperturaDelContadorYaExiste, ContabilidadSinIniciar } from '../../../dominio/errores.js';
import type { SolicitudDeLineaDeAperturaDeExcel } from '../../dto/apertura.dto.js';
import type { PartidaDto, PermisosDePartida, SolicitudDeLinea, SolicitudDePartida } from '../../dto/partida.dto.js';
import type { ConsultasDeApertura, LineaDeAperturaDelContador } from '../../puertos/puertos-de-apertura.js';
import type { ConsultasPartidas } from '../../puertos/puertos-de-partidas.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import type { CrearPartida } from '../partidas/crear-partida.js';
import type { EditarBorrador } from '../partidas/editar-borrador.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';

const GLOSA = 'Partida de apertura';
/** La ruta lo protege con `inicio.importar`; lo que mueva cuentas de control se vuelve a revisar al contabilizar. */
const PERMISOS: PermisosDePartida = { enCuentasDeControl: true, aprobarPropias: false };

const aSolicitudDeLinea = (linea: PartidaDto['lineas'][number]): SolicitudDeLinea => ({
  cuentaId: linea.cuentaId,
  debe: linea.debe,
  haber: linea.haber,
  descripcion: linea.descripcion,
  terceroId: linea.terceroId,
  localidadId: linea.localidadId,
  departamentoId: linea.departamentoId,
});

const aLineaNueva = (fila: SolicitudDeLineaDeAperturaDeExcel): SolicitudDeLinea => ({
  cuentaId: fila.cuentaId,
  debe: fila.debe ?? '0',
  haber: fila.haber ?? '0',
  descripcion: fila.descripcion,
  terceroId: fila.terceroId,
});

export interface DependenciasDeLaImportacionDeApertura {
  inicios: RepositorioInicios;
  consultas: ConsultasPartidas;
  apertura: Pick<ConsultasDeApertura, 'partidaDelContador'>;
  crear: Pick<CrearPartida, 'ejecutar'>;
  editar: Pick<EditarBorrador, 'ejecutar'>;
}

/**
 * Cada fila del Excel es una línea de la partida de apertura del contador: la primera crea el borrador (tipo
 * apertura, con la fecha de inicio contable) y las demás le agregan su línea; cuadrar y contabilizar se hace después, en
 * la pantalla de partidas. Todo el archivo es una sola importación (el mismo operador), así que la partida de la
 * importación se recuerda por él. Si ya hay otra partida de apertura escrita, no importa.
 */
export class ImportarAperturaDelContador {
  private readonly partidaDeLaImportacion = new WeakMap<Operador, string>();

  constructor(private readonly dependencias: DependenciasDeLaImportacionDeApertura) {}

  /** @throws AperturaDelContadorYaExiste, ContabilidadSinIniciar y los errores de `CrearPartida` y `EditarBorrador`. */
  async ejecutar(operador: Operador, fila: SolicitudDeLineaDeAperturaDeExcel): Promise<PartidaDto> {
    const partidaId = this.partidaDeLaImportacion.get(operador);
    const partida = partidaId
      ? await this.agregarLinea(operador, { partidaId, fila })
      : await this.crear(operador, fila);
    this.partidaDeLaImportacion.set(operador, partida.id);
    return partida;
  }

  private async crear(operador: Operador, fila: SolicitudDeLineaDeAperturaDeExcel): Promise<PartidaDto> {
    const { inicios, apertura, crear } = this.dependencias;
    const inicio = await inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    if ((await apertura.partidaDelContador(null)).existe) throw new AperturaDelContadorYaExiste();
    const solicitud: SolicitudDePartida = {
      tipo: 'apertura',
      fecha: inicio.fecha,
      glosa: GLOSA,
      lineas: [aLineaNueva(fila)],
    };
    return crear.ejecutar(operador, { solicitud, permisos: PERMISOS });
  }

  private async agregarLinea(
    operador: Operador,
    { partidaId, fila }: { partidaId: string; fila: SolicitudDeLineaDeAperturaDeExcel },
  ): Promise<PartidaDto> {
    const { consultas, editar } = this.dependencias;
    const actual = await consultas.obtener(partidaId);
    const solicitud: SolicitudDePartida = {
      tipo: 'apertura',
      fecha: actual.fecha,
      glosa: actual.glosa,
      lineas: [...actual.lineas.map(aSolicitudDeLinea), aLineaNueva(fila)],
    };
    return editar.ejecutar(operador, partidaId, { solicitud, permisos: PERMISOS });
  }
}

/** Las líneas de las partidas de apertura que escribió el contador, una por fila, para exportarlas. */
export class ListarLineasDeAperturaParaExcel {
  constructor(private readonly dependencias: Pick<DependenciasDeApertura, 'unidadDeTrabajo' | 'apertura'>) {}

  ejecutar(operador: Operador): Promise<LineaDeAperturaDelContador[]> {
    const { unidadDeTrabajo, apertura } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => apertura.lineasDelContador());
  }
}
