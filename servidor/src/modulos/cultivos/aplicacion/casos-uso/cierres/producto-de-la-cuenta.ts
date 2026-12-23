import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from '../../../dominio/base-de-la-cosecha.js';
import { cosechadoDelContrato } from '../../../dominio/cosechas-por-contrato.js';
import type { ArticuloCosechado } from '../../../dominio/lo-cosechado.js';
import type { HechosDeLaRenta } from '../../../dominio/avisos-de-renta-al-cerrar.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import {
  disponiblesDe,
  elegirProductoDeLaRenta,
  type EleccionDeProducto,
} from '../../../dominio/producto-de-la-renta.js';
import { principalDelDestino } from '../../../dominio/producto-principal.js';
import type { PapelDeProducto } from '../../../dominio/productos-de-cultivo.js';
import { estadoDelArticulo, type EstadoDelArticulo } from '../../../dominio/reglas-de-articulo-de-renta.js';
import { cantidadEnDiezmilesimas } from '../../../dominio/renta-en-especie.js';
import type { DevengoDeRenta, ProductoDelCultivo, RentasDelCiclo } from '../../puertos/renta-en-especie.js';

export interface EntradaDelProducto {
  contrato: ContratoDeRenta;
  contratos: readonly ContratoDeRenta[];
  parcelas: readonly ParcelaDeCiclo[];
  destinoId: string | null;
  delCultivo: readonly ProductoDelCultivo[];
  cosechas: ReadonlyMap<string, ArticuloCosechado>;
  ultimo: DevengoDeRenta | undefined;
  politica: PoliticaDeRenta;
  /** La base que usa el ciclo para repartir lo cosechado entre parcelas. */
  base: BaseDeLaCosecha;
}

export interface ProductoDeLaCuenta {
  articuloId: string;
  situacion: HechosDeLaRenta['situacion'];
  estado: EstadoDelArticulo;
  usadoSinCosecha: boolean;
  /** Los demás artículos cosechados. */
  otros: string[];
}

/** Los artículos cosechados para el contrato (en sus parcelas y en su vigencia), con el papel con que se cosecharon. */
function cosechadosPara(entrada: EntradaDelProducto): Map<string, PapelDeProducto> {
  const { contrato, contratos, parcelas, cosechas, base } = entrada;
  const conCosecha = [...cosechas].filter(([, { dias }]) => {
    const { total } = cosechadoDelContrato(contrato, { contratos, cosechas: dias, parcelas, base });
    return total !== null && cantidadEnDiezmilesimas(total) > 0n;
  });
  return new Map(conCosecha.map(([articuloId, { papel }]) => [articuloId, papel]));
}

/** Con qué producto se saca la cuenta de un contrato al cerrar; nulo si no se sabe cuál. */
export class ProductoDeLaRentaAlCerrar {
  constructor(private readonly rentas: RentasDelCiclo) {}

  async de(_operador: Operador, entrada: EntradaDelProducto): Promise<ProductoDeLaCuenta | null> {
    const { contrato, delCultivo, destinoId, ultimo } = entrada;
    const cosechados = cosechadosPara(entrada);
    if (ultimo) return this.devengado(ultimo.articuloId, cosechados);
    const principalDeHoy = principalDelDestino(delCultivo, destinoId)?.articuloId ?? null;
    const eleccion: EleccionDeProducto = elegirProductoDeLaRenta({
      ...{ cosechados, principalDeHoy },
      delContrato: contrato.articuloId,
    });
    const { articuloId, situacion, otros } = eleccion;
    if (articuloId === null) return null;
    const estado = await this.estado({ entrada, articuloId, situacion });
    return { articuloId, situacion, estado, usadoSinCosecha: !cosechados.has(articuloId), otros };
  }

  /** Con renta en el ciclo manda el artículo de la última. */
  private devengado(articuloId: string, cosechados: ReadonlyMap<string, PapelDeProducto>): ProductoDeLaCuenta {
    const otros = disponiblesDe(cosechados).filter((id) => id !== articuloId);
    const usadoSinCosecha = !cosechados.has(articuloId);
    return { articuloId, situacion: 'devengado', estado: 'mismo', usadoSinCosecha, otros };
  }

  private async estado({
    entrada,
    articuloId,
    situacion,
  }: {
    entrada: EntradaDelProducto;
    articuloId: string;
    situacion: HechosDeLaRenta['situacion'];
  }): Promise<EstadoDelArticulo> {
    if (situacion !== 'otro_del_pactado' && situacion !== 'sin_articulo') return 'mismo';
    const { contrato, politica } = entrada;
    const ultimo = await this.rentas.ultimoArticuloDelContrato(contrato.contratoId);
    return estadoDelArticulo({ politica, articuloId, delContrato: contrato.articuloId, ultimo });
  }
}
