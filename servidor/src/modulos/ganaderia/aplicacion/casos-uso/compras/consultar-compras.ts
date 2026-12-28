import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  CompraDto,
  FichaDeCompraDto,
  FiltroDeCompras,
  FiltroDeLineasDelLibro,
  LineaDelLibroParaLigarDto,
} from '../../dto/compra.dto.js';
import type { DependenciasDeCompras } from './dependencias-de-compras.js';
import { fichaDeCompra } from './fichas-de-compras.js';

const diaAnterior = (fecha: string): string =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export class ListarCompras {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /**
   * Con `sinFactura`, solo las que hay que comprobar en la contabilidad: vigentes, sin factura ligada, de un día anterior
   * y desde el inicio de la contabilidad (lo anterior va en la apertura). Las fechas del filtro solo acortan ese período.
   */
  ejecutar(operador: Operador, filtro: FiltroDeCompras): Promise<CompraDto[]> {
    const { unidadDeTrabajo, consultas, inicioContable, hato } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!filtro.sinFactura) return consultas.listar(filtro);
      const fechas = [filtro.desde, await inicioContable.fecha(operador)].filter((fecha) => typeof fecha === 'string');
      const ayer = diaAnterior(await hato.reloj.hoy(operador));
      const desde = fechas.sort().at(-1);
      const hasta = filtro.hasta && filtro.hasta < ayer ? filtro.hasta : ayer;
      return consultas.listar({ ...filtro, estado: 'vigente', desde, hasta });
    });
  }
}

export class ObtenerCompra {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  ejecutar(operador: Operador, compraId: string): Promise<FichaDeCompraDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => fichaDeCompra(this.dependencias, compraId));
  }
}

export class ListarLineasDelLibroParaLigar {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /** Las líneas del Libro de compras que se pueden ligar a una compra de ganado: vigentes y sin compra. */
  ejecutar(operador: Operador, filtro: FiltroDeLineasDelLibro): Promise<LineaDelLibroParaLigarDto[]> {
    const { unidadDeTrabajo, lineas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => lineas.disponibles(filtro));
  }
}
