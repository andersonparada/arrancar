import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { sumarDias } from '../../../dominio/fechas.js';
import type { ProductoPropuestoDto, PropuestaDeLoteDto } from '../../dto/captura.dto.js';
import type { RecetaDto, VersionDto } from '../../dto/receta.dto.js';
import type { PoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { enUnidadDe, medidaDeUnaUnidad } from './pesos-del-lote.js';

export interface DatosDePropuesta {
  receta: RecetaDto;
  version: VersionDto;
  pedido: { fecha: string };
  politica: PoliticaDeProduccion;
}

type Salida = ProductoPropuestoDto & { llevaLotes: boolean };

/** Lo que sale de la receta: su artículo o, con varios, cada producto. */
function escritas({ receta, version }: DatosDePropuesta) {
  if (receta.articuloId === null) return version.productos;
  const { unidadId, unidadNombre, diasDeVida } = version;
  const { articuloId, articuloNombre } = receta;
  return [{ articuloId, articuloNombre, unidadId, unidadNombre, diasDeVida, clase: 'principal' as const }];
}

export async function salidasDe(
  { inventario }: DependenciasDeOrdenes,
  operador: Operador,
  datos: DatosDePropuesta,
): Promise<Salida[]> {
  const productos = escritas(datos);
  const renglones = productos.map(({ articuloId, unidadId }) => ({ articuloId, unidadId, cantidad: '1' }));
  const medidos = await inventario.medir(operador, renglones, true);
  return productos.map(({ articuloId, articuloNombre, unidadId, unidadNombre, clase, diasDeVida }, i) => {
    const { manejaVencimiento: llevaVencimiento, manejaLotes: llevaLotes } = medidos[i]!;
    const venceEl = llevaVencimiento && diasDeVida ? sumarDias(datos.pedido.fecha, diasDeVida) : null;
    return {
      ...{ articuloId, articuloNombre, unidadId, unidadNombre, clase },
      ...{ llevaVencimiento, llevaLotes, venceEl },
    };
  });
}

/** Lo que hay de la materia prima, en la unidad de la receta. */
export async function enBodegaDe(
  { consultas, inventario }: DependenciasDeOrdenes,
  operador: Operador,
  { version, bodegaId }: { version: VersionDto; bodegaId: string | undefined },
): Promise<PropuestaDeLoteDto['enBodega']> {
  const base = version.renglones.find((renglon) => renglon.esBase);
  if (!base || !bodegaId) return [];
  const medidas = await medidaDeUnaUnidad(inventario, operador, base.articulos);
  const enBodega: PropuestaDeLoteDto['enBodega'] = [];
  for (const [i, { articuloId }] of base.articulos.entries()) {
    const existencia = await consultas.existenciaEn(bodegaId, articuloId);
    enBodega.push({ articuloId, cantidad: enUnidadDe(existencia, medidas[i]!.enBase) });
  }
  return enBodega;
}
