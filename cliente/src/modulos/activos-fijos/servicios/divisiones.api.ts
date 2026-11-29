import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type CausaDeDivision = 'manual' | 'separar_en_unidades' | 'traslado' | 'baja' | 'inventario';

/** Una división de un activo agrupado, como la manda el servidor; el dinero como texto con dos decimales. */
export interface Division {
  id: string;
  activoOrigenId: string;
  /** Es `null` si la división se anuló y el activo nuevo se borró. */
  activoNuevoId: string | null;
  codigoDelActivoNuevo: string;
  fecha: string;
  periodo: string;
  cantidadOriginal: number;
  cantidadSeparada: number;
  causa: CausaDeDivision;
  motivo: string;
  costoSeparado: string;
  costoFiscalSeparado: string;
  acumuladaContableSeparada: string;
  acumuladaFiscalSeparada: string;
  residualSeparado: string;
  estado: 'vigente' | 'anulada';
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo que se manda para separar una parte del grupo en un activo nuevo. */
export interface DatosDeDivision {
  cantidad: number;
  fecha: string;
  motivo: string;
  codigo: string | null;
}

/** Lo que se manda para separar el grupo en activos de una pieza. */
export interface DatosDeSeparacion {
  fecha: string;
  motivo: string;
  codigos: string[];
}

const RUTA = '/activos-fijos/activos';

export class ApiDivisiones {
  constructor(private readonly http: ClienteHttp) {}

  dividir(activoId: string, datos: DatosDeDivision) {
    return this.http.crear<Division>(`${RUTA}/${activoId}/dividir`, datos);
  }

  separar(activoId: string, datos: DatosDeSeparacion) {
    return this.http.crear<Division[]>(`${RUTA}/${activoId}/separar-en-unidades`, datos);
  }

  anular(divisionId: string, motivo: string) {
    return this.http.crear<Division>(`/activos-fijos/divisiones/${divisionId}/anular`, { motivo });
  }
}

export const apiDivisiones = new ApiDivisiones(clienteHttp);
