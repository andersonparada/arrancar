import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DatosDelPdfDeCertificado, DatosParaElCertificado } from '../dto/certificado.dto.js';
import type {
  CitaDeLaOrdinaria,
  DatosDelPdfDeRecibos,
  DetalleDeNovedad,
  EmpresaParaImprimir,
  PlanillaCitada,
  PoliticaDeImpresion,
  ReciboImprimible,
} from '../dto/impresion.dto.js';

/** Lee los recibos listos para imprimir; la base limita a los que el usuario ve (localidad y grupo). */
export interface ConsultasParaImprimir {
  recibos(planillaId: string): Promise<ReciboImprimible[]>;
  /** La fecha, las labores y el corte del día de esas novedades, para el detalle de lo trabajado. */
  detalleDeNovedades(novedadIds: string[]): Promise<DetalleDeNovedad[]>;
  /** Las ordinarias y complementarias aprobadas o pagadas que cubren la fecha y le pagan salario a la persona. */
  planillasQuePagaron(trabajadorId: string, fecha: string): Promise<PlanillaCitada[]>;
}

/** Dibuja los recibos en un PDF; no guarda nada. */
export interface GeneradorDePdfDeRecibos {
  generar(datos: DatosDelPdfDeRecibos): Promise<Buffer>;
}

/** El nombre y el NIT de la empresa que encabezan los recibos. */
export interface IdentidadDeLaEmpresa {
  datos(operador: Operador): Promise<EmpresaParaImprimir>;
}

/** Lee de la configuración cómo imprime la empresa sus recibos. */
export interface PoliticasDeImpresion {
  paraImprimir(contexto: ContextoEmpresa): Promise<PoliticaDeImpresion>;
}

/** Lee de una relación lo que lleva su certificado de trabajo; `null` si no existe o el usuario no la ve. */
export interface ConsultasDelCertificado {
  datos(relacionId: string): Promise<DatosParaElCertificado | null>;
}

/** Dibuja el certificado de trabajo en un PDF; no guarda nada. */
export interface GeneradorDePdfDeCertificado {
  generar(datos: DatosDelPdfDeCertificado): Promise<Buffer>;
}

/** La primera emisión de una constancia de liquidación y cuántas veces se ha impreso. */
export interface EmisionDeConstancia {
  /** La versión del texto con que se emitió la primera vez: las reimpresiones usan esa. */
  versionDelTexto: number;
  /** `aaaa-mm-dd` en la hora de Guatemala. */
  primeraEmision: string;
  /** Cuántas impresiones van, con la actual: 1 es el original y desde 2 son reimpresiones. */
  impresiones: number;
  /** La ordinaria que citó un original de las versiones 1 a 3; no cambia aunque después se anule. */
  ordinaria: CitaDeLaOrdinaria | null;
  /** Las planillas que citó el original desde la versión 4; tampoco cambian. */
  planillas: PlanillaCitada[];
}

/** Cuenta cada impresión de la constancia de un recibo aprobado y congela la versión de su texto. */
export interface EmisionesDeConstancia {
  /**
   * Suma una impresión; si es la primera, guarda `versionActual` y las planillas citadas. Corre dentro de la transacción de
   * quien imprime, que también genera el PDF: si la generación falla, la transacción se deshace y no queda conteo.
   */
  registrarImpresion(
    reciboId: string,
    versionActual: number,
    planillas: PlanillaCitada[],
  ): Promise<EmisionDeConstancia>;
}
