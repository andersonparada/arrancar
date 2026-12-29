import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  borradorDe,
  exigirActiva,
  ultimaPublicada,
  type Receta,
  type Version,
  type Renglon,
} from '../../../dominio/receta.js';
import { contenidoDe } from '../../puertos/repositorio-de-recetas.js';
import type { RecetaDto, VistaDeRecetas } from '../../dto/receta.dto.js';
import { recetaParaCambiar, RECURSO_DE_RECETAS, type DependenciasDeRecetas } from './dependencias-de-recetas.js';
import { recetaParaVer } from './recortar-receta.js';
import { exigirSePuedeHacerAsi } from './revisar-encaje.js';

export interface RecetaCambiada {
  receta: RecetaDto;
  avisos: string[];
}

const AVISO_DE_EXISTENCIA = 'Todavía queda existencia de este producto: se puede vender o sacar, pero revísela.';

/** Lo que se elige o se quita al vender no existe en lo que se hace por lote. */
const sinOpciones = (renglones: Renglon[]): Renglon[] =>
  renglones.map((renglon) => ({ ...renglon, seEligeAlVender: false, sePuedeQuitar: false }));

interface PedidoDeCambio {
  recetaId: string;
  vista: VistaDeRecetas;
  /** Quien lo pide tiene `cuentas-por-cobrar.productos.editar`. */
  puedeEditarProductos: boolean;
}

export class CambiarFormaDeReceta {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /**
   * Inactiva la receta y crea una copia en borrador con la otra forma: de «por lote» a «al vender» o al revés.
   * @throws RecursoNoEncontrado, RecetaInactiva, AlVenderNoDisponible.
   */
  ejecutar(operador: Operador, { recetaId, vista, puedeEditarProductos }: PedidoDeCambio) {
    const { unidadDeTrabajo, repositorio, consultas, inventario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async (): Promise<RecetaCambiada> => {
      const anterior = await recetaParaCambiar(repositorio, recetaId);
      exigirActiva(anterior);
      const seHace = anterior.seHace === 'por_lote' ? ('al_vender' as const) : ('por_lote' as const);
      await exigirSePuedeHacerAsi(this.dependencias, operador, { seHace });
      const versiones = await repositorio.versiones(recetaId);
      await this.inactivar(operador, anterior, ultimaPublicada(versiones));
      const nuevaId = await this.copiar(operador, { ...anterior, seHace }, versiones);
      const producto = [{ articuloId: anterior.articuloId, cantidad: '1' }];
      const [existencia] = await inventario.medir(operador, producto, true);
      const delProducto = await this.cambiarEnVentas(operador, { ...anterior, seHace }, puedeEditarProductos);
      return {
        receta: recetaParaVer(await consultas.obtener(nuevaId), vista),
        avisos: [...(existencia?.hayExistencia ? [AVISO_DE_EXISTENCIA] : []), ...delProducto],
      };
    });
  }

  /** El producto de Ventas cambia en el mismo paso; si no se puede, se avisa. */
  private async cambiarEnVentas(operador: Operador, { articuloId, seHace }: Receta, aplicar: boolean) {
    const descarga = seHace === 'al_vender' ? ('receta' as const) : ('existencia' as const);
    const productos = await this.dependencias.ventas.cambiarDescarga(operador, { articuloId, descarga, aplicar });
    if (productos.length === 0) return [];
    const nombres = productos.map((nombre) => `«${nombre}»`).join(', ');
    if (!aplicar) return [`Falta cambiar en Productos cómo se descarga ${nombres}.`];
    const aviso = `En Productos se cambió cómo se descarga ${nombres}.`;
    return seHace === 'al_vender' ? [aviso, 'Publique la receta nueva antes de venderlo.'] : [aviso];
  }

  private async inactivar(operador: Operador, receta: Receta, publicada: Version | null): Promise<void> {
    const { repositorio, consultas, inventario, auditoria } = this.dependencias;
    const anterior = await consultas.obtener(receta.id);
    await repositorio.guardar({ ...receta, activa: false });
    if (publicada && receta.seHace === 'al_vender') {
      await inventario.marcarSiLlevaExistencia(operador, receta.articuloId, true);
    }
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_RECETAS, registroId: receta.id, accion: 'inactivar' as const, anterior },
      motivo: 'Cambió la forma de hacerlo',
    });
  }

  private async copiar(operador: Operador, datos: Receta, versiones: Version[]): Promise<string> {
    const { repositorio } = this.dependencias;
    const receta: Receta = { ...datos, id: Identificador.nuevo().valor, copiadaDeId: datos.id, activa: true };
    await repositorio.agregar(receta, operador.empresaId);
    const origen = borradorDe(versiones) ?? ultimaPublicada(versiones);
    if (!origen) return receta.id;
    const contenido = contenidoDe(origen);
    const renglones = receta.seHace === 'por_lote' ? sinOpciones(contenido.renglones) : contenido.renglones;
    const borrador: Version = {
      ...contenido,
      renglones,
      ...{ id: Identificador.nuevo().valor, recetaId: receta.id, numero: 1 },
      ...{ estado: 'borrador' as const, vigenteDesde: null },
    };
    await repositorio.guardarBorrador(borrador, operador.empresaId);
    return receta.id;
  }
}
