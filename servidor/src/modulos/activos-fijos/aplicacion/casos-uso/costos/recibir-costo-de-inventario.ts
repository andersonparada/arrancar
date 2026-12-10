import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { costoDeInventario } from '../../../dominio/costo-de-inventario.js';
import { ActivoSinObraEnConstruccion } from '../../../dominio/errores-de-costo.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { eventoDeCapitalizacion } from './eventos-de-costos.js';

/** Lo que trae la orden `activos-fijos.recibir_costo_de_inventario`. */
export interface CostoDeInventarioPedido {
  activoId: string;
  documentoDeInventarioId: string;
  fecha: string;
  montoCentavos: number;
  claseDeCosto?: 'construccion' | 'adquisicion';
}

export class RecibirCostoDeInventario {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /**
   * Atiende la orden de Inventarios (INV-AF): lo que salió de sus bodegas hacia un activo en construcción se suma a su
   * costo con `origen = 'inventario'` y el documento de la salida como referencia (sin llave). Corre en la transacción
   * de la salida, con el activo bloqueado. Publica `activo_capitalizado`.
   * @throws RecursoNoEncontrado si el activo no existe.
   * @throws ActivoSinObraEnConstruccion si el activo no es del balance o no está en construcción.
   * @throws CostoInvalido si el monto no es mayor que cero.
   */
  ejecutar(operador: Operador, pedido: CostoDeInventarioPedido): Promise<{ costoId: string }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.recibir(operador, pedido));
  }

  private async recibir(operador: Operador, pedido: CostoDeInventarioPedido): Promise<{ costoId: string }> {
    const { repositorio, costos, clases, reloj, publicadorEventos } = this.dependencias;
    const [activo] = await repositorio.buscarBloqueando([pedido.activoId]);
    if (!activo) throw new RecursoNoEncontrado('El activo');
    const { codigo, tipoDeRegistro, estado, claseId } = activo.instantanea();
    if (tipoDeRegistro !== 'activo' || estado !== 'en_construccion') throw new ActivoSinObraEnConstruccion(codigo);
    const costo = costoDeInventario({ ...pedido, empresaId: Identificador.desde(operador.empresaId) });
    await costos.agregarVarios([costo]);
    const clase = await clases.buscar(Identificador.desde(claseId));
    const incisoFiscal = clase!.instantanea().incisoFiscal;
    await publicadorEventos.publicar([
      eventoDeCapitalizacion({ activo, incisoFiscal }, [costo], await reloj.hoy(operador)),
    ]);
    return { costoId: costo.id.valor };
  }
}
