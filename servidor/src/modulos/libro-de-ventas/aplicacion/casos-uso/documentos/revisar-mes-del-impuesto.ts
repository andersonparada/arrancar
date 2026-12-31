import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RevisionDelMesDelImpuesto } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { CambioDeRegimenEntreMeses } from '../../../dominio/errores-de-una-venta.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import type { CatalogosParaDocumentos, HistorialFiscalParaVentas } from '../../puertos/puertos-de-documentos.js';
import { resolverLineas } from './resolutor-de-lineas.js';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  historial: HistorialFiscalParaVentas;
  catalogos: Pick<CatalogosParaDocumentos, 'conceptos'>;
}

/** Atiende `libro-de-ventas.revisar_mes_del_impuesto`: no cambia nada. */
export class RevisarMesDelImpuesto {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws CambioDeRegimenEntreMeses */
  ejecutar(operador: Operador, datos: RevisionDelMesDelImpuesto): Promise<{ hayServicios: boolean }> {
    const { unidadDeTrabajo, catalogos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [delImpuesto, deLaEmision] = [
        await this.regimenEn(operador, datos.fechaDelImpuesto),
        await this.regimenEn(operador, datos.fechaDeEmision),
      ];
      if (delImpuesto !== deLaEmision) throw new CambioDeRegimenEntreMeses();
      const { lineas } = await resolverLineas(
        catalogos,
        datos.lineas.map((linea) => ({
          ...{ conceptoDeIngresoId: linea.conceptoDeIngresoId, descripcion: linea.descripcion },
          ...{ total: deCentavos(linea.totalCentavos), claseFiscal: linea.claseFiscal ?? null },
          ...{ tipo: null, otrosImpuestos: null },
        })),
      );
      return { hayServicios: lineas.some((linea) => linea.tipo === 'servicio') };
    });
  }

  private async regimenEn({ empresaId }: Operador, fecha: string) {
    const regimen = await this.dependencias.historial.regimenEn(empresaId, primerDiaDelMes(fecha), false);
    return regimen?.regimenIva ?? null;
  }
}
