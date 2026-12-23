import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import { cosechadoDelContrato, type CosechaDelDia } from '../../../dominio/cosechas-por-contrato.js';
import type { HechosDeLaRenta } from '../../../dominio/avisos-de-renta-al-cerrar.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { elegirProductoDeLaRenta } from '../../../dominio/producto-de-la-renta.js';
import { estadoDelArticulo, type EstadoDelArticulo } from '../../../dominio/reglas-de-articulo-de-renta.js';
import { cantidadEnDiezmilesimas } from '../../../dominio/renta-en-especie.js';
import type { DevengoDeRenta, ProductoDelCultivo, RentasDelCiclo } from '../../puertos/renta-en-especie.js';

export interface EntradaDelProducto {
  contrato: ContratoDeRenta;
  contratos: readonly ContratoDeRenta[];
  parcelas: readonly ParcelaDeCiclo[];
  destinoId: string | null;
  delCultivo: readonly ProductoDelCultivo[];
  cosechas: ReadonlyMap<string, readonly CosechaDelDia[]>;
  ultimo: DevengoDeRenta | undefined;
  politica: PoliticaDeRenta;
}

export interface ProductoDeLaCuenta {
  articuloId: string;
  situacion: HechosDeLaRenta['situacion'];
  estado: EstadoDelArticulo;
  usadoSinCosecha: boolean;
  /** Los demás artículos cosechados. */
  otros: string[];
}

/** Los artículos cosechados para el contrato: en sus parcelas y en su vigencia. */
function cosechadosPara({ contrato, contratos, parcelas, cosechas }: EntradaDelProducto): Set<string> {
  const conCosecha = [...cosechas].filter(([, dias]) => {
    const { total } = cosechadoDelContrato(contrato, { contratos, cosechas: dias, parcelas });
    return total !== null && cantidadEnDiezmilesimas(total) > 0n;
  });
  return new Set(conCosecha.map(([articuloId]) => articuloId));
}

/** Con qué producto se saca la cuenta de un contrato al cerrar; nulo si no se sabe cuál. */
export class ProductoDeLaRentaAlCerrar {
  constructor(private readonly rentas: RentasDelCiclo) {}

  async de(_operador: Operador, entrada: EntradaDelProducto): Promise<ProductoDeLaCuenta | null> {
    const { contrato, delCultivo, destinoId, ultimo } = entrada;
    const delContrato = contrato.articuloId;
    const cosechados = cosechadosPara(entrada);
    const eleccion = elegirProductoDeLaRenta({ delCultivo, cosechados, destinoId, delContrato });
    if (ultimo) return this.devengado(ultimo.articuloId, { eleccion, cosechados });
    const { articuloId, situacion, otros } = eleccion;
    if (articuloId === null) return null;
    const estado = await this.estado({ entrada, articuloId, situacion });
    return { articuloId, situacion, estado, usadoSinCosecha: !cosechados.has(articuloId), otros };
  }

  /** Con renta en el ciclo manda el artículo de la última. */
  private devengado(
    articuloId: string,
    { eleccion, cosechados }: { eleccion: { otros: string[]; articuloId: string | null }; cosechados: Set<string> },
  ): ProductoDeLaCuenta {
    const cosechadosDelCultivo = [eleccion.articuloId, ...eleccion.otros].filter(
      (id): id is string => id !== null && id !== articuloId && cosechados.has(id),
    );
    const usadoSinCosecha = !cosechados.has(articuloId);
    return { articuloId, situacion: 'devengado', estado: 'mismo', usadoSinCosecha, otros: cosechadosDelCultivo };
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
