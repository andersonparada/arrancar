import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El reporte junta lo de todas las bodegas: quien no las ve todas lo recibiría incompleto (§13). */
export class ReporteSinAlcanceTotal extends ReglaDeNegocioInfringida {
  readonly codigo = 'reporte_sin_alcance_total';

  constructor(reporte: string) {
    super(`Para sacar «${reporte}» necesita ver todas las bodegas de la empresa.`, { reporte });
  }
}

const NOMBRES_DE_MES: Readonly<Record<string, string>> = { '06': 'junio', '12': 'diciembre' };

/** El reporte semestral sale de la foto del cierre: el mes de corte debe estar cerrado. */
export class SemestreSinCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'semestre_sin_cerrar';

  constructor(periodo: string) {
    const mes = NOMBRES_DE_MES[periodo.slice(5, 7)] ?? periodo.slice(0, 7);
    super(
      `Primero cierre el mes de ${mes} de ${periodo.slice(0, 4)} en el inventario: el reporte sale de ese cierre.`,
      {
        periodo,
      },
    );
  }
}

/** El detalle del Libro de inventarios lleva el cierre de diciembre del año pedido. */
export class AnioSinCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'anio_sin_cerrar';

  constructor(anio: number) {
    super(`Primero cierre el mes de diciembre de ${anio} en el inventario: el libro lleva ese cierre.`, { anio });
  }
}
