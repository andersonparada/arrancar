import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { VentasPorLigar } from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type { VentasAnotadas } from '../../puertos/puertos-de-ligas.js';

const NADA: VentasPorLigar = { ventas: [], enOtraCaja: 0, delCliente: 0, delDia: null };

/** «Elegir otras ventas»: las ventas sin factura del cliente (o sin cliente) que se pueden juntar en una factura. */
export class ConsultarVentasPorLigar {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
      ventasAnotadas: VentasAnotadas;
      reloj: Reloj;
    },
  ) {}

  ejecutar(operador: Operador, pedido: { clienteId?: string | undefined; fecha?: string | undefined }) {
    const { unidadDeTrabajo, ventasAnotadas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await ventasAnotadas.activo(operador))) return NADA;
      return ventasAnotadas.buscar(operador, {
        clienteId: pedido.clienteId ?? null,
        totalCentavos: null,
        fecha: pedido.fecha ?? (await reloj.hoy(operador)),
        conLoDelDia: false,
      });
    });
  }
}
