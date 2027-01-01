import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { complementoDelGoce } from '../dominio/vacaciones/complemento-del-goce.js';
import { fechasDe } from './goces-del-calculo.js';
import { avisosDelDiario } from './pago-del-goce.js';
import type { GocePorMedir, SueldoDeLosComplementos } from './sueldo-de-los-complementos.js';
import type { ValoradorDelGoce } from './valorador-del-goce.js';

export interface ComplementoMedido {
  /** Lo que falta, en centavos; 0 si con su sueldo ya quedaron pagadas. */
  monto: number;
  /** Lo que conviene revisar del promedio, sin cifras. */
  avisos: string[];
}

/**
 * Mide el complemento de un goce «con su sueldo» (PL-COM-e): lo usan la planilla de vacaciones y el finiquito, así las
 * dos cuentas son la misma.
 */
export class MedidorDeComplementos {
  constructor(
    private readonly valorador: Pick<ValoradorDelGoce, 'condicion' | 'datos' | 'diario'>,
    private readonly sueldo: Pick<SueldoDeLosComplementos, 'exigir'>,
  ) {}

  /** @throws TrabajadorSinCondicionEnLaFecha o ComplementoSinSueldoPagado */
  async medir(operador: Operador, goce: GocePorMedir): Promise<ComplementoMedido> {
    const fechas = fechasDe({ ...goce, novedadId: '', pago: 'con_su_sueldo' });
    const condicion = await this.valorador.condicion(goce);
    const datos = await this.valorador.datos(operador, goce);
    await this.sueldo.exigir(goce, datos.historial.recibos);
    const diario = await this.valorador.diario(operador, { condicion, datos, fechas });
    const monto = complementoDelGoce(diario, { recibos: datos.historial.recibos, fechas });
    return { monto, avisos: avisosDelDiario(diario).map(({ codigo }) => codigo) };
  }
}
