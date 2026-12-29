import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SinBorrador } from '../../../dominio/errores.js';
import { borradorDe, exigirActiva, type Receta } from '../../../dominio/receta.js';
import { revisarPublicacion } from '../../../dominio/revision-de-version.js';
import { contenidoDe } from '../../puertos/repositorio-de-recetas.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';
import { recetaParaCambiar, RECURSO_DE_RECETAS, type DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { avisosDeProductos } from './avisos-de-productos.js';
import { recetaParaVer } from './recortar-receta.js';
import { revisarConInventario } from './revisar-con-inventario.js';
import { exigirSePuedeHacerAsi, revisarEncaje } from './revisar-encaje.js';

interface Pedido {
  recetaId: string;
  vigenteDesde: string;
  vista: VistaDeRecetas;
  /** Quien publica tiene `cuentas-por-cobrar.productos.editar`. */
  puedeEditarProductos?: boolean;
}

/** La receta publicada y, si hay algo que decir de sus productos, los avisos. */
export type RecetaPublicada = RecetaDto & { avisos?: string[] };

export class PublicarVersion {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /**
   * El borrador pasa a regir desde la fecha dada. Lo que se hace al vender deja de llevar existencia.
   * @throws RecursoNoEncontrado, RecetaInactiva, SinBorrador, RecetaInvalida, VigenciaInvalida, RecetaCircular,
   * RecetaAlVenderDentroDeOtra, AlVenderNoDisponible, IngredienteMuyPequeno, UnidadSinConversion.
   */
  ejecutar(operador: Operador, pedido: Pedido): Promise<RecetaPublicada> {
    const { recetaId, vigenteDesde, vista } = pedido;
    const { unidadDeTrabajo, repositorio, consultas, inventario, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const receta = await recetaParaCambiar(repositorio, recetaId);
      exigirActiva(receta);
      const versiones = await repositorio.versiones(recetaId);
      const borrador = borradorDe(versiones);
      if (!borrador) throw new SinBorrador();
      const version = contenidoDe(borrador);
      revisarPublicacion({ borrador: version, seHace: receta.seHace, versiones, vigenteDesde });
      await exigirSePuedeHacerAsi(this.dependencias, operador, receta);
      await revisarConInventario(inventario, operador, { version, productoId: receta.articuloId });
      await revisarEncaje(this.dependencias, { receta, version, desde: vigenteDesde });
      const anterior = await consultas.obtener(recetaId);
      await repositorio.publicar(borrador.id, vigenteDesde);
      const avisos = receta.seHace === 'al_vender' ? await this.alVender(operador, receta, pedido) : [];
      await auditoria.registrar({ recurso: RECURSO_DE_RECETAS, registroId: recetaId, accion: 'publicar', anterior });
      const publicada = recetaParaVer(await consultas.obtener(recetaId), vista);
      return avisos.length === 0 ? publicada : { ...publicada, avisos };
    });
  }

  /** Lo que se hace al vender no lleva existencia, y sus productos pasan a sacar los ingredientes. */
  private async alVender(operador: Operador, { articuloId }: Receta, { puedeEditarProductos = false }: Pedido) {
    const { inventario, ventas } = this.dependencias;
    await inventario.marcarSiLlevaExistencia(operador, articuloId, false);
    return avisosDeProductos(ventas, operador, { articuloId, seHace: 'al_vender', aplicar: puedeEditarProductos });
  }
}
