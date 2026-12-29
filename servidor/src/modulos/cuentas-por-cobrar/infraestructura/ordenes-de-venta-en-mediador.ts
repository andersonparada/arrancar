import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../core/compartido/dominio/errores.js';
import '../../core/contratos/inventarios.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  AnulacionDeSalida,
  DevolucionDeSalida,
  OrdenesDeInventarios,
  PedidoDeSalida,
  ResultadoDeSalida,
} from '../aplicacion/puertos/puertos-de-descarga.js';
import { RequiereInventarios } from '../dominio/errores-de-descarga.js';

const MODULO = 'cuentas-por-cobrar';

/** Lo apartado como pérdida por aprobar tampoco alcanza para vender. */
const SIN_EXISTENCIA = ['existencia_negativa', 'cantidad_apartada_por_perdida'];

const tieneCodigo = (error: unknown, codigo: string): error is ErrorEsperado =>
  error instanceof ErrorEsperado && error.codigo === codigo;

/** Las órdenes de la venta a Inventarios, por el mediador y en la transacción de quien las pide. */
export class OrdenesDeVentaEnMediador implements OrdenesDeInventarios {
  constructor(private readonly unidadDeTrabajo: UnidadDeTrabajo) {}

  /** En un punto de guardado: si no alcanza la existencia se deshace solo la orden. */
  async registrarSalida(operador: Operador, pedido: PedidoDeSalida): Promise<ResultadoDeSalida> {
    const { origenId, ...datos } = pedido;
    try {
      const respuesta = await this.enviando(() =>
        this.unidadDeTrabajo.aislar(() =>
          mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
            ...datos,
            origen: { modulo: MODULO, documentoId: origenId },
          }),
        ),
      );
      return {
        tipo: 'hecha',
        documentoId: respuesta.documentoId,
        costoCentavos: respuesta.costoCentavos,
        costosPorRenglon: respuesta.porLinea.map((linea) => linea.costoCentavos),
      };
    } catch (error) {
      if (!SIN_EXISTENCIA.some((codigo) => tieneCodigo(error, codigo))) throw error;
      const { articuloId = null } = ((error as ErrorEsperado).detalles ?? {}) as { articuloId?: string };
      return { tipo: 'sin_existencia', articuloId };
    }
  }

  async anularSalida(operador: Operador, { origenId, motivo }: AnulacionDeSalida): Promise<boolean> {
    try {
      await this.enviando(() =>
        this.unidadDeTrabajo.aislar(() =>
          mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
            origen: { modulo: MODULO, documentoId: origenId },
            clase: 'salida_por_venta',
            motivo,
          }),
        ),
      );
      return true;
    } catch (error) {
      if (tieneCodigo(error, 'mes_cerrado')) return false;
      throw error;
    }
  }

  async anularDevolucion(operador: Operador, { origenId, motivo }: AnulacionDeSalida): Promise<void> {
    await this.enviando(() =>
      mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
        origen: { modulo: MODULO, documentoId: origenId },
        clase: 'devolucion_de_venta',
        motivo,
      }),
    );
  }

  async devolverSalida(operador: Operador, { origenId, fecha, motivo, renglones }: DevolucionDeSalida) {
    const { documentoId, costoCentavos } = await this.enviando(() =>
      mediador.enviar(operador, 'inventarios.registrar_devolucion_de_venta', {
        origen: { modulo: MODULO, documentoId: origenId },
        fecha,
        observaciones: motivo,
        renglones,
      }),
    );
    return { documentoId, costoCentavos };
  }

  async exigirMesAbierto(operador: Operador, fecha: string): Promise<void> {
    await this.enviando(() => mediador.enviar(operador, 'inventarios.exigir_mes_abierto', { fecha }));
  }

  /** Con el módulo Inventarios desactivado se falla cerrado: nunca se da por descargado o devuelto. */
  private async enviando<Respuesta>(orden: () => Promise<Respuesta>): Promise<Respuesta> {
    try {
      return await orden();
    } catch (error) {
      if (error instanceof ModuloNoDisponible) throw new RequiereInventarios();
      throw error;
    }
  }
}
