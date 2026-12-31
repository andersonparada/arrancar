import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FaltaElPrecioDeProducto, SinBorrador } from '../../../dominio/errores.js';
import {
  articuloDe,
  borradorDe,
  exigirActiva,
  versionVigente,
  type DatosDeVersion,
  type Receta,
  type Version,
} from '../../../dominio/receta.js';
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

type PedidoConVersiones = Pedido & { versiones: readonly Version[] };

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
      revisarPublicacion({ borrador: version, forma: receta, versiones, vigenteDesde });
      await this.exigirPrecios(version, vista);
      await exigirSePuedeHacerAsi(this.dependencias, operador, receta);
      await revisarConInventario(inventario, operador, { version, articuloId: receta.articuloId });
      await revisarEncaje(this.dependencias, { receta, version, desde: vigenteDesde });
      const anterior = await consultas.obtener(recetaId);
      await repositorio.publicar(borrador.id, vigenteDesde);
      const avisos =
        receta.seHace === 'al_vender' ? await this.alVender(operador, receta, { ...pedido, versiones }) : [];
      await auditoria.registrar({ recurso: RECURSO_DE_RECETAS, registroId: recetaId, accion: 'publicar', anterior });
      const publicada = recetaParaVer(await consultas.obtener(recetaId), vista);
      return avisos.length === 0 ? publicada : { ...publicada, avisos };
    });
  }

  /** Sin el precio de cada producto no hay con qué repartir el costo. */
  private async exigirPrecios({ productos }: DatosDeVersion, { verCostos }: VistaDeRecetas): Promise<void> {
    const falta = productos.find((producto) => producto.precioDeReferencia === null);
    if (!falta) return;
    const nombres = await this.dependencias.repositorio.nombresDeArticulos([falta.articuloId]);
    throw new FaltaElPrecioDeProducto(nombres.get(falta.articuloId) ?? 'un producto', verCostos);
  }

  /** Lo que se hace al vender no lleva existencia, y sus productos pasan a sacar los ingredientes. */
  private async alVender(operador: Operador, receta: Receta, pedido: PedidoConVersiones) {
    const articuloId = articuloDe(receta);
    const { inventario, ventas, reloj } = this.dependencias;
    const { puedeEditarProductos = false, versiones, vigenteDesde } = pedido;
    await inventario.marcarSiLlevaExistencia(operador, articuloId, false);
    const cambio = { articuloId, seHace: 'al_vender' as const, aplicar: puedeEditarProductos };
    const avisos = await avisosDeProductos(ventas, operador, cambio);
    const hoy = await reloj.hoy(operador);
    if (vigenteDesde <= hoy || versionVigente(versiones, hoy)) return avisos;
    const dia = vigenteDesde.split('-').reverse().join('/');
    return [...avisos, `La receta rige desde el ${dia}: hasta ese día no se podrá vender.`];
  }
}
