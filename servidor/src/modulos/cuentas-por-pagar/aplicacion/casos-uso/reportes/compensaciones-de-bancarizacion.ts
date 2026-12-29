import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CompensacionDeBancarizacionDto } from '../../dto/reportes-de-bancarizacion.dto.js';
import type { CompensacionSinEscritura } from '../../puertos/puertos-de-bancarizacion-del-reporte.js';
import { claveDeProveedorYMes, marcar, type EfectosPorCargo } from './armado-de-bancarizacion.js';

export const LEYENDA_DE_COMPENSACIONES =
  'Compensar no es pagar por banco: sin escritura pública, la SAT podría rechazar el gasto o el crédito del IVA de lo compensado. Consulte a su contador.';

interface ParaArmarCompensaciones {
  compensaciones: readonly CompensacionSinEscritura[];
  /** La suma del mes de cada proveedor y mes. */
  sumas: ReadonlyMap<string, number>;
  /** De esas sumas, las que llegan al umbral. */
  llegan: ReadonlyMap<string, number>;
  efectos: EfectosPorCargo;
  umbralCentavos: number;
  soloConEfecto: boolean;
}

/** Las que llegan al umbral por el mes o por un documento; con `soloConEfecto`, las que tienen algo que perder. */
export function armarCompensaciones(por: ParaArmarCompensaciones): CompensacionDeBancarizacionDto[] {
  const { compensaciones, sumas, llegan, efectos, umbralCentavos, soloConEfecto } = por;
  return compensaciones
    .filter(
      ({ proveedorId, fecha, cargos }) =>
        llegan.has(claveDeProveedorYMes(proveedorId, fecha)) ||
        cargos.some(({ totalCentavos }) => totalCentavos >= umbralCentavos),
    )
    .filter(({ cargos }) => !soloConEfecto || cargos.some((cargo) => marcar(cargo, efectos).marcas.marcas.length > 0))
    .map(({ montoCentavos, cargos, ...compensacion }) => ({
      ...compensacion,
      documentos: cargos.map(({ etiqueta }) => etiqueta),
      compensado: deCentavos(montoCentavos),
      sumaDelMes: deCentavos(
        sumas.get(claveDeProveedorYMes(compensacion.proveedorId, compensacion.fecha)) ?? montoCentavos,
      ),
    }));
}
