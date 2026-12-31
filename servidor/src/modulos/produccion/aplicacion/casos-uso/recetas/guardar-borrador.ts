import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { VersionPublicada } from '../../../dominio/errores.js';
import {
  borradorDe,
  exigirActiva,
  ultimaPublicada,
  type DatosDeVersion,
  type Receta,
  type Version,
} from '../../../dominio/receta.js';
import { revisarBorrador } from '../../../dominio/revision-de-version.js';
import type { RecetaDto, SolicitudDeReceta, VistaDeRecetas } from '../../dto/receta.dto.js';
import { recetaParaCambiar, type DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { montosSegunLaVista, recetaParaVer } from './recortar-receta.js';
import { revisarConInventario } from './revisar-con-inventario.js';
import { exigirSePuedeHacerAsi } from './revisar-encaje.js';

interface Pedido {
  recetaId: string;
  solicitud: SolicitudDeReceta;
  vista: VistaDeRecetas;
}

export class GuardarBorrador {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /**
   * Cambia la receta y deja el contenido como borrador (lo publicado sigue rigiendo igual). Con algo ya publicado, ni el
   * producto ni la forma de hacerlo cambian aquí.
   * @throws RecursoNoEncontrado, RecetaInactiva, VersionPublicada, AccesoDenegado, RecetaInvalida, UnidadSinConversion.
   */
  ejecutar(operador: Operador, { recetaId, solicitud, vista }: Pedido): Promise<RecetaDto> {
    const { unidadDeTrabajo, repositorio, consultas, inventario } = this.dependencias;
    const { version: escrita, ...datos } = solicitud;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetaParaCambiar(repositorio, recetaId);
      exigirActiva(receta);
      const versiones = await repositorio.versiones(recetaId);
      this.exigirCambioPermitido(receta, { ...datos, publicada: ultimaPublicada(versiones) !== null });
      await exigirSePuedeHacerAsi(this.dependencias, operador, datos);
      const anterior = borradorDe(versiones) ?? ultimaPublicada(versiones);
      const contenido = montosSegunLaVista(escrita, anterior, vista);
      revisarBorrador(contenido, datos);
      await revisarConInventario(inventario, operador, { version: contenido, articuloId: datos.articuloId });
      await repositorio.guardar({ ...receta, ...datos });
      const borrador = this.borrador(recetaId, versiones, contenido);
      await repositorio.guardarBorrador(borrador, operador.empresaId);
      return recetaParaVer(await consultas.obtener(recetaId), vista);
    });
  }

  private exigirCambioPermitido(
    receta: Receta,
    cambio: Pick<Receta, 'articuloId' | 'rinde' | 'seHace'> & { publicada: boolean },
  ): void {
    const distinta =
      receta.articuloId !== cambio.articuloId || receta.rinde !== cambio.rinde || receta.seHace !== cambio.seHace;
    if (cambio.publicada && distinta) {
      throw new VersionPublicada('El producto y la forma de hacerlo ya no cambian: use «Cambiar la forma de hacerlo».');
    }
  }

  private borrador(recetaId: string, versiones: Version[], contenido: DatosDeVersion): Version {
    const actual = borradorDe(versiones);
    const numero = actual?.numero ?? Math.max(0, ...versiones.map((v) => v.numero)) + 1;
    const id = actual?.id ?? Identificador.nuevo().valor;
    return { ...contenido, id, recetaId, numero, estado: 'borrador', vigenteDesde: null };
  }
}
