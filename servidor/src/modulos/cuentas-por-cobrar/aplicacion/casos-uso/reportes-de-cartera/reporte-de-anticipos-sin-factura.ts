import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { armarAnticiposSinFactura } from '../../../dominio/reportes-de-cartera/anticipos-sin-factura.js';
import { describirFiltros } from '../../../dominio/reportes-de-cartera/filtros-del-reporte.js';
import type { DependenciasDeReportesDeCartera } from '../../apoyo/reportes-de-cartera/dependencias.js';
import { anticiposSinFacturaDto, type AnticiposSinFacturaDto } from '../../dto/reportes-de-cartera.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export interface SolicitudDeAnticipos {
  incluirSinVencer: boolean;
}

type Dependencias = DependenciasDeReportesDeCartera & {
  inscripcion: { estaInscrita(empresaId: string): Promise<boolean> };
};

/**
 * «Anticipos con servicio vencido sin factura» (§24.10-F3): es el control del aviso que deja registrar un anticipo sin
 * factura, a hoy. No se puede apagar. En una empresa no inscrita se llama «Anticipos por liquidar».
 */
export class ReporteDeAnticiposSinFactura extends CasoDeUsoConFuncion<SolicitudDeAnticipos, AnticiposSinFacturaDto> {
  readonly requisito = exento('Solo lee; no se puede apagar');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudDeAnticipos): Promise<AnticiposSinFacturaDto> {
    const { consultas, reloj, inscripcion } = this.dependencias;
    const { incluirSinVencer } = solicitud;
    const reporte = armarAnticiposSinFactura(await consultas.anticiposDeServicio(), {
      hoy: await reloj.hoy(operador),
      inscrita: await inscripcion.estaInscrita(operador.empresaId),
      incluirSinVencer,
    });
    const filtros = describirFiltros([
      incluirSinVencer ? 'Incluye los que aún no llegan a su fecha' : 'Solo los que ya pasaron su fecha',
    ]);
    return anticiposSinFacturaDto({ ...reporte, filtros, notas: [reporte.ayuda] });
  }
}
