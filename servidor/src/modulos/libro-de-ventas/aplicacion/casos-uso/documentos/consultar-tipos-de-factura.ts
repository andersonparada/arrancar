import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { avisoDeMesCerrado } from '../../../dominio/mes-cerrado.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { tiposParaLaFecha, type TiposParaLaFecha } from '../../../dominio/tipos-de-factura-del-regimen.js';
import type { HistorialFiscalParaVentas, LectorDeConfiguracionDeVentas } from '../../puertos/puertos-de-documentos.js';
import { partidaDeUnMesCerrado, type DependenciasDelMesCerrado } from './mes-cerrado-en-contabilidad.js';

interface Dependencias extends DependenciasDelMesCerrado {
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  historial: HistorialFiscalParaVentas;
  configuracion: LectorDeConfiguracionDeVentas;
}

type Tipos = TiposParaLaFecha & { avisoDeMesCerrado?: string };

/**
 * Qué facturas caben en el régimen que la empresa tenía el mes de una fecha de emisión y, si ese mes ya cerró en
 * Contabilidad, qué decirle a quien la va a registrar.
 */
export class ConsultarTiposDeFactura {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, fecha: string): Promise<Tipos> {
    const { unidadDeTrabajo, historial, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const periodo = primerDiaDelMes(fecha);
      const regimen = await historial.regimenEn(operador.empresaId, periodo, false);
      const { fechaDeDerogacion } = await configuracion.paraEmpresa(operador);
      const tipos = tiposParaLaFecha({ regimen: regimen?.regimenIva ?? null, fecha, fechaDeDerogacion });
      const partidaEn = await partidaDeUnMesCerrado(this.dependencias, operador, fecha);
      if (!partidaEn) return tipos;
      const regimenes = { regimenIva: tipos.regimenIva, regimenIsr: regimen?.regimenIsr ?? null };
      return { ...tipos, avisoDeMesCerrado: avisoDeMesCerrado({ fechaEmision: fecha, partidaEn, ...regimenes }) };
    });
  }
}
