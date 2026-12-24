import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type {
  ContratosDeRenta,
  DevengoDeRenta,
  ProductoDelCultivo,
  RentasDelCiclo,
} from '../aplicacion/puertos/renta-en-especie.js';

/** Las rentas de un ciclo que cada prueba ponga: los devengos por contrato y lo que el cultivo ofrece. */
export class RentasDelCicloEnMemoria implements RentasDelCiclo {
  devengos = new Map<string, DevengoDeRenta[]>();
  /** Los productos de cada cultivo; `''` vale para cualquiera. */
  productos = new Map<string, ProductoDelCultivo[]>();
  /** El artículo de la última renta de cada contrato. */
  ultimos = new Map<string, string>();
  arrendamiento: string | null = null;
  articulos = new Map<string, { nombre: string; unidad: string }>();
  bloquearRentasDelContrato: RentasDelCiclo['bloquearRentasDelContrato'] = async () => undefined;

  /** El único producto, principal y sin destino, para cualquier cultivo. */
  principal(articuloId: string, precioDeReferencia: string | null) {
    this.productos.set('', [{ articuloId, papel: 'principal', destinoId: null, precioDeReferencia }]);
  }
  async contratosConDevengos() {
    return [...this.devengos.keys()];
  }
  async devengosDelContrato(entrada: { contratoId: string }) {
    return this.devengos.get(entrada.contratoId) ?? [];
  }
  async productosDelCultivo(cultivoId: string) {
    return this.productos.get(cultivoId) ?? this.productos.get('') ?? [];
  }
  async ultimoArticuloDelContrato(contratoId: string) {
    return this.ultimos.get(contratoId) ?? null;
  }
  async rubroDeArrendamiento() {
    return this.arrendamiento;
  }
  async descripcionDeArticulo(articuloId: string) {
    return this.articulos.get(articuloId) ?? { nombre: 'Maíz', unidad: 'quintal' };
  }
}

/** El contrato con los días en que manda solo en las parcelas pedidas. */
export const conCubiertasDe = (contrato: ContratoDeRenta, parcelaIds: readonly string[]): ContratoDeRenta => ({
  ...contrato,
  cubiertas: contrato.cubiertas.filter((tramo) => parcelaIds.includes(tramo.parcelaId)),
});

/** Los contratos de renta de las parcelas del ciclo, fijos por prueba. */
export class ContratosDeRentaFijos implements ContratosDeRenta {
  contratos: ContratoDeRenta[] = [];

  /** Como el caso de uso real: sin pedir parcelas, no dice en qué días manda en ninguna. */
  async obtener(_operador: Operador, contratoId: string, parcelaIds: string[] = []) {
    return conCubiertasDe(
      this.contratos.find((contrato) => contrato.contratoId === contratoId)!,
      parcelaIds,
    );
  }
  async enEspecieDeParcelas() {
    return this.contratos;
  }
  async deDivisiones() {
    return [];
  }
}
