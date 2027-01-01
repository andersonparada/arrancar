import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RecetaDto, VersionDto } from '../../dto/receta.dto.js';
import type { DependenciasDeRecetas } from './dependencias-de-recetas.js';

/** Una fila por ingrediente, sin costos (sirve de base para importar en PRO-1d). */
export interface FilaDeReceta {
  receta: string;
  productoCodigo: string;
  producto: string;
  seHace: string;
  rinde: string;
  unidadDelRendimiento: string;
  ingrediente: string;
  veces: number;
  articuloCodigo: string;
  articulo: string;
  cantidad: string;
  unidad: string;
  mermaPorcentaje: string;
  principal: boolean;
}

/** La que rige hoy; si ninguna, el borrador o la última. */
function versionParaExportar(versiones: VersionDto[], hoy: string): VersionDto | undefined {
  const rige = versiones
    .filter((v) => v.estado === 'publicada' && v.vigenteDesde! <= hoy)
    .sort((a, b) => b.vigenteDesde!.localeCompare(a.vigenteDesde!))[0];
  return rige ?? versiones.find((v) => v.estado === 'borrador') ?? versiones[0];
}

function filasDe(receta: RecetaDto, version: VersionDto): FilaDeReceta[] {
  const comun = {
    receta: receta.nombre,
    productoCodigo: receta.articuloCodigo,
    producto: receta.articuloNombre,
    seHace: receta.seHace,
    rinde: version.rendimiento,
    unidadDelRendimiento: version.unidadNombre,
  };
  return version.renglones.flatMap(({ nombre, veces, articulos }) =>
    articulos.map((a) => ({
      ...comun,
      ...{ ingrediente: nombre, veces, articuloCodigo: a.articuloCodigo, articulo: a.articuloNombre },
      ...{ cantidad: a.cantidad, unidad: a.unidadNombre },
      ...{ mermaPorcentaje: a.mermaPorcentaje, principal: a.principal },
    })),
  );
}

const SIN_INCLUIR = 'No se incluyó: esta receta da varios productos y todavía no sale en Excel.';

/** La exportación no falla: dice cuál dejó fuera. */
const noIncluida = (receta: string): Partial<FilaDeReceta> => ({ receta, producto: SIN_INCLUIR });

export class FilasDeRecetas {
  constructor(private readonly dependencias: DependenciasDeRecetas) {}

  /** Las recetas activas; de las de varios productos solo su aviso. */
  ejecutar(operador: Operador): Promise<Partial<FilaDeReceta>[]> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const activas = await consultas.listar({}, hoy);
      const filas = await unoPorUno(activas, async ({ id, rinde, nombre }) => {
        if (rinde === 'varios') return [noIncluida(nombre)];
        const receta = await consultas.obtener(id);
        const version = versionParaExportar(receta.versiones, hoy);
        return version ? filasDe(receta, version) : [];
      });
      return filas.flat();
    });
  }
}
