import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CatalogosDeGanaderiaDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeCatalogosDeGanaderia } from '../../puertos/consultas-de-catalogos.js';
import type { SembrarRazas } from '../razas/sembrar-razas.js';

/** Qué listas pide quien llama: cada una exige el permiso de la ventana que la usa. */
export interface ListasPedidas {
  establecimientos: boolean;
  productosSanitarios: boolean;
  /** Quien ve animales: sus fincas y potreros, para filtrar el hato. */
  animales: boolean;
  /** Quien da de alta o corrige animales: además terceros, razas y fierros. */
  altaDeAnimales: boolean;
  /** Quien registra aplicaciones sanitarias: los productos activos con sus días de retiro. */
  aplicaciones: boolean;
  /** Quien registra ordeños: las fincas y los terceros (compradores de la leche). */
  leche: boolean;
  /** Quien filtra reportes, compras o ventas por tercero: solo id y nombre. */
  tercerosParaFiltrar: boolean;
  /** Quien registra o corrige lotes: las instalaciones activas. */
  instalaciones: boolean;
}

/**
 * Las fincas y los terceros (establecimientos y animales), los artículos (productos sanitarios) y los potreros,
 * razas y fierros (animales); lo no pedido va vacío.
 */
export class ObtenerCatalogosDeGanaderia {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      consultas: ConsultasDeCatalogosDeGanaderia;
      reloj: Reloj;
      sembrarRazas: Pick<SembrarRazas, 'ejecutar'>;
    },
  ) {}

  ejecutar(operador: Operador, pedidas: ListasPedidas): Promise<CatalogosDeGanaderiaDto> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    const {
      establecimientos,
      productosSanitarios,
      animales,
      altaDeAnimales,
      aplicaciones,
      leche,
      tercerosParaFiltrar,
      instalaciones,
    } = pedidas;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      fincas: await siSePidio(establecimientos || animales || leche, () => consultas.fincas()),
      terceros: await siSePidio(establecimientos || altaDeAnimales || leche || tercerosParaFiltrar, () =>
        consultas.terceros(),
      ),
      articulos: await siSePidio(productosSanitarios, () => consultas.articulos()),
      parcelas: await siSePidio(animales, async () => consultas.parcelas(await reloj.hoy(operador))),
      razas: await siSePidio(altaDeAnimales, () => this.razas(operador)),
      fierros: await siSePidio(altaDeAnimales, () => consultas.fierros()),
      productosSanitarios: await siSePidio(aplicaciones, () => consultas.productosSanitarios()),
      instalaciones: await siSePidio(instalaciones, () => consultas.instalaciones()),
    }));
  }

  /** Antes de leerlas se dan las sugeridas de las especies recién habilitadas, sin pasar por la pantalla de Razas. */
  private async razas(operador: Operador) {
    await this.dependencias.sembrarRazas.ejecutar(operador);
    return this.dependencias.consultas.razas();
  }
}

/** La lista que devuelve la consulta si se pidió; si no, vacía y sin consultar. */
const siSePidio = <T>(pedida: boolean, consulta: () => Promise<T[]>): Promise<T[]> =>
  pedida ? consulta() : Promise.resolve([]);
