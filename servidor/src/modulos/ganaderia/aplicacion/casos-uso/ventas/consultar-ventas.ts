import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeVentaDto, FiltroDeVentas, VentaDto } from '../../dto/venta.dto.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { fichaDeVenta, ventaConSituacion } from './fichas-de-ventas.js';
import { conDocumentoLigado } from './documento-ligado.js';

export class ListarVentas {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Las ventas de ganado con lo que les falta de documento a hoy. Con `sinDocumento`, solo las vigentes sin documento
   * que valga y de un día anterior (Pendientes: «Ventas de ganado sin documento»).
   */
  ejecutar(operador: Operador, filtro: FiltroDeVentas): Promise<VentaDto[]> {
    const { unidadDeTrabajo, consultas, reloj, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const dias = await configuracion.diasParaLigarDocumento(operador);
      const ventas = await consultas.listar({ ...filtro, hoy });
      const conSituacion = ventas.map((venta) => ventaConSituacion(venta, hoy, dias));
      // Una por una: todas van por la transacción de la petición.
      const conDocumento: VentaDto[] = [];
      for (const venta of conSituacion) conDocumento.push(await conDocumentoLigado(this.dependencias, operador, venta));
      return conDocumento;
    });
  }
}

export class ObtenerVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, ventaId: string): Promise<FichaDeVentaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const ficha = await fichaDeVenta(this.dependencias, operador, ventaId);
      return conDocumentoLigado(this.dependencias, operador, ficha);
    });
  }
}
