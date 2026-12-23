import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DescartadasDto, FiltrosDeDescartadas, LineaDescartadaDto } from '../../dto/descartadas.dto.js';
import type { ConsultasDescartadas, FilaDescartada } from '../../puertos/consultas-descartadas.js';

export const DESCARTADAS_POR_PAGINA = 50;

function lineaDescartada({ costoCentavos, descartadaEn, ...fila }: FilaDescartada): LineaDescartadaDto {
  return { ...fila, costo: deCentavos(costoCentavos), descartadaEn: descartadaEn.toISOString() };
}

interface DependenciasDeDescartadas {
  unidadDeTrabajo: UnidadDeTrabajo;
  descartadas: ConsultasDescartadas;
}

export class ListarDescartadas {
  constructor(private readonly dependencias: DependenciasDeDescartadas) {}

  /** Lo descartado de la bandeja, de 50 en 50, para poder devolverlo (AF-3d). */
  ejecutar(operador: Operador, filtros: FiltrosDeDescartadas = {}): Promise<DescartadasDto> {
    const { unidadDeTrabajo, descartadas } = this.dependencias;
    const pagina = filtros.pagina ?? 1;
    const limite = { cantidad: DESCARTADAS_POR_PAGINA, salto: (pagina - 1) * DESCARTADAS_POR_PAGINA };
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, total } = await descartadas.pagina(filtros, limite);
      const proveedores = await descartadas.proveedores();
      return { lineas: filas.map(lineaDescartada), total, pagina, porPagina: DESCARTADAS_POR_PAGINA, proveedores };
    });
  }
}
