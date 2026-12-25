import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { tiposParaLaFecha, type TiposParaLaFecha } from '../../../dominio/tipos-de-factura-del-regimen.js';
import type { HistorialFiscalParaVentas, LectorDeConfiguracionDeVentas } from '../../puertos/puertos-de-documentos.js';

interface Dependencias {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  historial: HistorialFiscalParaVentas;
  configuracion: LectorDeConfiguracionDeVentas;
}

/** Qué facturas caben en el régimen que la empresa tenía el mes de una fecha de emisión. */
export class ConsultarTiposDeFactura {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, fecha: string): Promise<TiposParaLaFecha> {
    const { unidadDeTrabajo, historial, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const periodo = primerDiaDelMes(fecha);
      const regimen = await historial.regimenEn(operador.empresaId, periodo, false);
      const { fechaDeDerogacion } = await configuracion.paraEmpresa(operador);
      return tiposParaLaFecha({ regimen: regimen?.regimenIva ?? null, fecha, fechaDeDerogacion });
    });
  }
}
