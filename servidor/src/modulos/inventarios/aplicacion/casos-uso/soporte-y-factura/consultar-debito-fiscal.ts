import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { sinDebitoFiscal } from '../../../dominio/factura-del-faltante.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

export interface DebitoFiscalDeUnaFecha {
  generaDebitoFiscal: boolean;
  sinDatosFiscales: boolean;
}

/** Para el formulario, antes de que exista el ajuste: solo dos booleanos, nunca el régimen ni el NIT (§INV-SF J). */
export class ConsultarDebitoFiscal {
  constructor(private readonly dependencias: Pick<DependenciasDeSoporteYFactura, 'unidadDeTrabajo' | 'fiscal'>) {}

  ejecutar(operador: Operador, fecha: string): Promise<DebitoFiscalDeUnaFecha> {
    const { unidadDeTrabajo, fiscal } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const regimen = await fiscal.regimenDeIvaEn(fecha);
      return { generaDebitoFiscal: !sinDebitoFiscal(regimen), sinDatosFiscales: regimen === null };
    });
  }
}
