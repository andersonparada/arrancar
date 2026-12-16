import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DatosDelPdfDeCertificado, DatosParaElCertificado } from '../dto/certificado.dto.js';
import type {
  DatosDelPdfDeRecibos,
  EmpresaParaImprimir,
  PoliticaDeImpresion,
  ReciboImprimible,
} from '../dto/impresion.dto.js';

/** Lee los recibos listos para imprimir; la base limita a los que el usuario ve (localidad y grupo). */
export interface ConsultasParaImprimir {
  recibos(planillaId: string): Promise<ReciboImprimible[]>;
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
