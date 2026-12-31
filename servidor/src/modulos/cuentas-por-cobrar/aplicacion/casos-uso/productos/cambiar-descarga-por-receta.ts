import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { Producto } from '../../../dominio/producto.js';
import type { ConsultasProductos } from '../../puertos/consultas-productos.js';
import type { RepositorioProductos } from '../../puertos/repositorio-productos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

type Orden = OrdenesEntreModulos['cuentas-por-cobrar.cambiar_descarga_de_producto'];

interface Dependencias {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  repositorio: Pick<RepositorioProductos, 'conArticulo' | 'guardar' | 'buscar'>;
  consultas: Pick<ConsultasProductos, 'obtener'>;
}

/** La orden `cuentas-por-cobrar.cambiar_descarga_de_producto`, que pide Producción al cambiar una receta de forma. */
export class CambiarDescargaPorReceta extends CasoDeUsoConFuncion<Orden['datos'], Orden['respuesta']> {
  readonly requisito = exento('Catálogo de configuración: se mantiene aunque la función esté apagada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    const { articuloId, descarga, aplicar } = datos;
    const candidatos = await this.dependencias.repositorio.conArticulo(articuloId);
    const porCambiar = candidatos.filter((producto) => producto.instantanea().descarga !== descarga);
    if (aplicar) await unoPorUno(porCambiar, (producto) => this.cambiar(producto, descarga));
    return { productos: porCambiar.map((producto) => producto.instantanea().nombre) };
  }

  private async cambiar({ id }: Producto, descarga: 'existencia' | 'receta'): Promise<void> {
    const { repositorio, consultas, auditoria } = this.dependencias;
    // Entero, con sus componentes: `guardar` los reescribe.
    const producto = (await repositorio.buscar(id))!;
    if (!producto.cambiarFormaDeHacer(descarga)) return;
    const antes = await consultas.obtener(id.valor);
    await repositorio.guardar(producto);
    const anterior = { antes, despues: await consultas.obtener(id.valor) };
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.productos',
      registroId: id.valor,
      accion: 'corregir',
      anterior,
    });
  }
}
