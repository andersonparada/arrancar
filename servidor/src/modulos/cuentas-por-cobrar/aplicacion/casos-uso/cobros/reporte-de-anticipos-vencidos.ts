import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cobroDto, type CobroDto } from '../../dto/cobro.dto.js';
import type { DependenciasDeLeerCobros } from '../../apoyo/cobros/dependencias-de-cobros.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export interface ReporteDeAnticiposVencidosDto {
  /** El día contra el que se compara la fecha pactada. */
  hoy: string;
  cobros: CobroDto[];
  /** Lo que sigue a favor de los clientes sin factura ni aplicación. */
  totalSinFacturar: string;
}

/**
 * El reporte «Anticipos con servicio vencido sin factura» (§24.10-F3): cobros vigentes de servicio cuya fecha pactada
 * ya pasó y que aún tienen saldo a favor. Es el control del aviso que deja registrar un anticipo sin factura; no se
 * puede apagar.
 */
export class ReporteDeAnticiposDeServicioVencidos extends CasoDeUsoConFuncion<void, ReporteDeAnticiposVencidosDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<ReporteDeAnticiposVencidosDto> {
    const { cobros, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const filas = await cobros.anticiposDeServicioVencidos(hoy);
    const total = filas.reduce((suma, { saldoAFavorCentavos }) => suma + saldoAFavorCentavos, 0);
    return { hoy, cobros: filas.map(cobroDto), totalSinFacturar: deCentavos(total) };
  }
}
