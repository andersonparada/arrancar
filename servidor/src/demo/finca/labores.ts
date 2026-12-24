/** Las labores de la cuadrilla de temporada y los insumos que se aplican a cada siembra, en Cultivos. */
import type { Lote, Renglon } from './datos.js';
import type { Finca } from './finca.js';

export interface LaborDelDia {
  fecha: string;
  lote: Lote;
  tipo: string;
  jornales: number;
}

/** Los jornales son de gente afiliada al IGSS: llevan cuotas patronales. */
export async function anotarLabor(finca: Finca, { fecha, lote, tipo, jornales }: LaborDelDia): Promise<void> {
  await finca.actores.duena.post('/api/cultivos/labores', {
    ...{ cicloId: finca.ciclos.get(lote), fecha, tipoDeLaborId: finca.tipos.get(tipo) },
    ...{ jornales: String(jornales), jornalesConIgss: String(jornales) },
  });
}

export interface Aplicacion {
  fecha: string;
  lote: Lote;
  rubro: string;
  renglones: readonly Renglon[];
}

/** Saca de la bodega los insumos y los carga a la siembra. */
export async function aplicarInsumos(finca: Finca, { fecha, lote, rubro, renglones }: Aplicacion): Promise<void> {
  await finca.actores.duena.post('/api/cultivos/aplicaciones', {
    ...{ cicloId: finca.ciclos.get(lote), fecha, bodegaId: finca.bodegaId, rubroId: finca.rubros.get(rubro) },
    renglones: renglones.map(([codigo, cantidad]) => ({
      articuloId: finca.articulos.get(codigo),
      cantidad: String(cantidad),
    })),
  });
}
