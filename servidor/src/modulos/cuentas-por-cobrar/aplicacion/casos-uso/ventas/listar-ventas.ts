import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeVentas, PaginacionDeVentas, PaginaDeVentasDto } from '../../dto/lista-de-ventas.dto.js';
import type { ListaDeVentas } from '../../puertos/puertos-de-ventas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  lista: ListaDeVentas;
}

type Pedido = { filtro: FiltroDeVentas; paginacion: PaginacionDeVentas };

/** La lista de ventas ya hechas, para encontrar una, reimprimirla o anularla. */
export class ListarVentas extends CasoDeUsoConFuncion<Pedido, PaginaDeVentasDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_: Operador, { filtro, paginacion }: Pedido): Promise<PaginaDeVentasDto> {
    return this.dependencias.lista.listar(filtro, paginacion);
  }
}
