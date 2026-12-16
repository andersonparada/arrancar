import type { ClaseDeTrabajo } from '../../dominio/datos-de-puesto.js';
import type { CausaDeFin } from '../../dominio/datos-de-relacion.js';
import type { EmpresaParaImprimir } from './impresion.dto.js';

/** Lo que se lee de una relación terminada para su certificado de trabajo (CT art. 87). */
export interface DatosParaElCertificado {
  trabajador: { nombre: string; codigo: string };
  fechaDeInicio: string;
  antiguedadDesde: string;
  /** `null` si la relación sigue vigente. */
  fechaDeFin: string | null;
  causaDeFin: CausaDeFin | null;
  nombreDelPuesto: string;
  claseDeTrabajo: ClaseDeTrabajo;
  /** El último período de pago de una planilla aprobada o pagada; `null` si nunca se le pagó en el sistema. */
  ultimoPeriodo: { desde: string; hasta: string; ordinario: number; extraordinario: number } | null;
}

/** Lo que el trabajador pide que conste además de lo obligatorio; nada de esto se guarda. */
export interface PedidoDelCertificado {
  eficiencia?: string;
  conducta?: string;
  causa?: boolean;
}

/** Un dato del certificado: su rótulo y su valor como se imprimen. */
export interface FilaDelCertificado {
  rotulo: string;
  valor: string;
}

/** Lo que dice el certificado, ya con el texto como se imprime: nada fuera de lo que lista el artículo 87. */
export interface Certificado {
  filas: FilaDelCertificado[];
  /** Lo que el trabajador pidió que conste: cada texto ya partido en líneas. */
  pedidos: { rotulo: string; lineas: string[] }[];
  nota: string;
}

export interface DatosDelPdfDeCertificado {
  empresa: EmpresaParaImprimir;
  certificado: Certificado;
  trabajador: { nombre: string; codigo: string };
}
