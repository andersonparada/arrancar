import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ArticuloDelMostradorDto } from '../../dto/existencias-del-mostrador.dto.js';
import type {
  EstadoPorDescargar,
  LineaPorDescargar,
  LineaPorDescargarDto,
  PorDescargarDto,
} from '../../dto/por-descargar.dto.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { IngredienteDeLinea, OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';
import { ingredientesConExistencia } from '../../apoyo/por-descargar/ingredientes-por-descargar.js';
import type { PendientesDeDescarga } from '../../puertos/puertos-de-pendientes.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export const MAXIMO_POR_DESCARGAR = 500;
const DIA_EN_MILISEGUNDOS = 86_400_000;

interface Dependencias {
  guardia: GuardiaDeFunciones;
  pendientes: PendientesDeDescarga;
  controles: ConfiguracionDeControles;
  inventarios: LecturasDeInventarios;
  reloj: Reloj;
  produccion: Pick<OrdenesDeProduccion, 'ingredientesDe'>;
}

interface BodegaALaVista {
  bodega: { id: string; nombre: string };
  articulos: Map<string, ArticuloDelMostradorDto>;
}

const diasEntre = (desde: string, hasta: string): number =>
  Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA_EN_MILISEGUNDOS));

type Existencia = Pick<LineaPorDescargarDto, 'problema' | 'bodega' | 'unidad' | 'disponible' | 'manejaLotes' | 'lotes'>;

const SIN_ARTICULO = { unidad: null, disponible: null, manejaLotes: false, lotes: [] };

/** Sin vista de la bodega, se dice por qué: la caja no la tiene o quien mira no la ve. */
function existenciaDe({ articuloId, bodegaId }: LineaPorDescargar, vista: BodegaALaVista | null): Existencia {
  if (!vista) {
    const problema = bodegaId ? 'usuario_sin_bodega_de_la_caja' : 'caja_sin_bodega';
    return { ...SIN_ARTICULO, problema, bodega: null };
  }
  const { unidad, disponible, manejaLotes, lotes } = vista.articulos.get(articuloId) ?? SIN_ARTICULO;
  return { problema: null, bodega: vista.bodega, unidad, disponible, manejaLotes, lotes };
}

/** La existencia del artículo de la línea y, en la que se hace al momento, la de cada ingrediente. */
function vistaDe(
  linea: LineaPorDescargar,
  vista: BodegaALaVista | null,
  ingredientes: ReadonlyMap<string, IngredienteDeLinea[]>,
) {
  const deReceta = linea.descarga === 'receta';
  return {
    ...existenciaDe(linea, vista),
    ingredientes: deReceta ? ingredientesConExistencia(ingredientes.get(linea.lineaId) ?? [], vista?.articulos) : null,
  };
}

/** La bandeja «Por descargar» y lo que se quedó sin descargar al anular. */
export class ListarPorDescargar extends CasoDeUsoConFuncion<EstadoPorDescargar, PorDescargarDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** Las líneas de las cajas que se ven, con su antigüedad y lo que hay hoy en la bodega de cada caja. */
  protected async correr(operador: Operador, estado: EstadoPorDescargar): Promise<PorDescargarDto> {
    const { pendientes, controles, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const { loteVencido } = await controles.de(operador);
    const halladas = await pendientes.listar(estado, MAXIMO_POR_DESCARGAR + 1);
    const lineas = halladas.slice(0, MAXIMO_POR_DESCARGAR);
    const deReceta = lineas.filter((linea) => linea.descarga === 'receta').map((linea) => linea.lineaId);
    const ingredientes = await this.dependencias.produccion.ingredientesDe(operador, deReceta);
    const bodegas = await this.bodegasDe(lineas, ingredientes);
    return {
      hoy,
      loteVencido,
      hayMas: halladas.length > lineas.length,
      lineas: lineas.map((linea) => ({
        ...linea,
        dias: diasEntre(linea.fechaDeDescarga, hoy),
        ...vistaDe(linea, bodegas.get(linea.bodegaId ?? '') ?? null, ingredientes),
      })),
    };
  }

  private async bodegasDe(
    lineas: readonly LineaPorDescargar[],
    ingredientes: ReadonlyMap<string, IngredienteDeLinea[]>,
  ): Promise<Map<string, BodegaALaVista>> {
    const vistas = new Map<string, BodegaALaVista>();
    for (const bodegaId of new Set(lineas.flatMap((linea) => (linea.bodegaId ? [linea.bodegaId] : [])))) {
      const vista = await this.bodegaALaVista(
        bodegaId,
        lineas
          .filter((linea) => linea.bodegaId === bodegaId)
          .flatMap((linea) => [
            linea.articuloId,
            ...(ingredientes.get(linea.lineaId) ?? []).map((ingrediente) => ingrediente.articuloId),
          ]),
      );
      if (vista) vistas.set(bodegaId, vista);
    }
    return vistas;
  }

  private async bodegaALaVista(bodegaId: string, articuloIds: string[]): Promise<BodegaALaVista | null> {
    const { inventarios } = this.dependencias;
    const bodega = await inventarios.bodega(bodegaId);
    if (!bodega) return null;
    const ids = [...new Set(articuloIds)];
    const articulos = await inventarios.existenciasDe(bodegaId, ids);
    return { bodega, articulos: new Map(articulos.map((articulo) => [articulo.articuloId, articulo])) };
  }
}
