import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { diasEntre } from '../../../dominio/subproducto-tras-cierre.js';
import type {
  CicloCerradoParaSubproductoDto,
  ProductoParaCosecharDto,
  ProductosDeCicloDto,
} from '../../dto/catalogos.dto.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import type { ConfiguracionDeCosechas } from '../../puertos/cosechas.js';
import type { ProductoDeCultivoDto } from '../../dto/producto-de-cultivo.dto.js';
import type { ConsultasDeProductosDeCultivo } from '../../puertos/productos-de-cultivo.js';
import { parcelasParaElegir } from './parcelas-para-elegir.js';
import { productosParaCosechar } from './obtener-catalogos-de-cultivos.js';

/**
 * Los ciclos cerrados hace hasta `dias` días, para elegirlos al registrar un subproducto con `costo_cero` u
 * `otros_ingresos` (`cultivos.cosechas.dias_subproducto_tras_cierre`). Con `rechazar` no se ofrece ninguno.
 */
export function ciclosCerradosParaSubproductos(
  ciclos: readonly CicloDto[],
  ventana: { hoy: string; dias: number },
): CicloCerradoParaSubproductoDto[] {
  return ciclos.flatMap(({ estado, fechaDeCierre, ...ciclo }) => {
    if (estado !== 'cerrado' || fechaDeCierre === null || diasEntre(fechaDeCierre, ventana.hoy) > ventana.dias)
      return [];
    const { id, codigo, nombre, localidadId, baseDeLaCosecha } = ciclo;
    const parcelas = parcelasParaElegir(ciclo.parcelas);
    return [{ id, codigo, nombre, localidadId, fechaDeCierre, baseDeLaCosecha, parcelas }];
  });
}

/** De los productos de un ciclo cerrado solo se ofrecen los subproductos: lo demás pide reabrir el ciclo. */
export function soloSubproductos(productos: readonly ProductoParaCosecharDto[]): ProductoParaCosecharDto[] {
  return productos.filter(({ papel }) => papel === 'subproducto');
}

/** Los ciclos cerrados que aún reciben subproductos y los subproductos que cada uno ofrece. */
export interface CerradosParaSubproductos {
  ciclosCerradosParaSubproductos: CicloCerradoParaSubproductoDto[];
  productosDeCiclosCerrados: ProductosDeCicloDto[];
}

/** Lo que la empresa eligió para los subproductos con el ciclo cerrado decide si se ofrece algún ciclo cerrado. */
export class CatalogoDeCerradosParaSubproductos {
  constructor(
    private readonly puertos: {
      configuracion: ConfiguracionDeCosechas;
      reloj: Reloj;
      productos: ConsultasDeProductosDeCultivo;
    },
  ) {}

  /** Con `rechazar` (lo predeterminado) no se ofrece ninguno: queda la guía de vender directo en Ventas. */
  async obtener(operador: Operador, ciclos: readonly CicloDto[]): Promise<CerradosParaSubproductos> {
    const parametros = await this.puertos.configuracion.obtener(operador);
    if (parametros.subproductoTrasCierre === 'rechazar')
      return { ciclosCerradosParaSubproductos: [], productosDeCiclosCerrados: [] };
    const hoy = await this.puertos.reloj.hoy(operador);
    const cerrados = ciclosCerradosParaSubproductos(ciclos, { hoy, dias: parametros.diasSubproductoTrasCierre });
    return {
      ciclosCerradosParaSubproductos: cerrados,
      productosDeCiclosCerrados: await this.subproductosDe(
        ciclos.filter(({ id }) => cerrados.some((c) => c.id === id)),
      ),
    };
  }

  /** Los productos se piden una vez por cultivo. */
  private async subproductosDe(ciclos: readonly CicloDto[]): Promise<ProductosDeCicloDto[]> {
    const porCultivo = new Map<string, ProductoDeCultivoDto[]>();
    for (const { cultivoId } of ciclos)
      if (!porCultivo.has(cultivoId)) porCultivo.set(cultivoId, await this.puertos.productos.listar(cultivoId));
    return ciclos.map(({ id, cultivoId, destinoId }) => ({
      cicloId: id,
      productos: soloSubproductos(productosParaCosechar(porCultivo.get(cultivoId) ?? [], destinoId)),
    }));
  }
}
