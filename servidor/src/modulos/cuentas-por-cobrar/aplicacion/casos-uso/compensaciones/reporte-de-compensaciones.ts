import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { rangoDelReporte } from '../../../dominio/reportes-de-cartera/rango.js';
import type { DependenciasDeCompensaciones } from '../../apoyo/compensaciones/dependencias-de-compensaciones.js';
import { compensacionDto, type CompensacionDto } from '../../dto/compensacion.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** El tope de filas: es el mismo de importar y exportar. */
const MAXIMO_DE_FILAS = 5000;

export interface PeriodoDeCompensaciones {
  desde?: string;
  hasta?: string;
  clienteId?: string;
}

export interface ReporteDeCompensacionesDto {
  desde: string;
  hasta: string;
  filas: CompensacionDto[];
  /** Solo las vigentes; las anuladas se listan pero no suman. */
  total: string;
  notas: string[];
}

/** Las compensaciones con fecha en el período, de la más vieja a la más nueva, vigentes y anuladas. */
export class ReporteDeCompensaciones extends CasoDeUsoConFuncion<PeriodoDeCompensaciones, ReporteDeCompensacionesDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
  }

  /** @throws RangoDeCarteraInvalido */
  protected async correr(operador: Operador, periodo: PeriodoDeCompensaciones): Promise<ReporteDeCompensacionesDto> {
    const { reloj, lecturas } = this.dependencias;
    const { desde, hasta } = rangoDelReporte(periodo, await reloj.hoy(operador));
    const filtro = { desde, hasta, clienteId: periodo.clienteId };
    const { filas, total } = await lecturas.listar(filtro, { pagina: 1, limite: MAXIMO_DE_FILAS });
    const ordenadas = filas.reverse().map(compensacionDto);
    const vigentes = ordenadas.filter(({ estado }) => estado === 'vigente');
    return {
      desde,
      hasta,
      filas: ordenadas,
      total: deCentavos(vigentes.reduce((suma, { monto }) => suma + aCentavos(monto), 0)),
      notas: total > filas.length ? [`Solo salen las ${MAXIMO_DE_FILAS} más recientes: acorte el período.`] : [],
    };
  }
}
