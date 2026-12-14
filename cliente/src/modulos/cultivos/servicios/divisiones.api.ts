import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { UnidadDeSuperficie } from '../composables/superficie/edicion-de-superficie';

/** Lo que pasó al ciclo nuevo de un rubro; el dinero viaja como texto. */
export interface RenglonDeDivision {
  rubroId: string;
  rubroNombre: string;
  monto: string;
}

/** Una división de ciclo tal como la manda el servidor. */
export interface Division {
  id: string;
  localidadId: string;
  cicloDeOrigenId: string;
  cicloDeOrigenCodigo: string;
  cicloNuevoId: string;
  cicloNuevoCodigo: string;
  fecha: string;
  areaTrasladadaM2: string;
  areaDelOrigenM2: string;
  monto: string;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  renglones: RenglonDeDivision[];
}

/** El área que pasa de una parcela, en la unidad que el operador escribió. */
export interface DatosDeParcelaQuePasa {
  parcelaId: string;
  cantidad: string;
  unidad: UnidadDeSuperficie;
  varasPorLadoDeCuerda: number | null;
}

/** Lo que se manda para dividir un ciclo. */
export interface DatosDeDivision {
  fecha: string;
  codigo: string;
  nombre: string;
  destinoId: string | null;
  parcelas: DatosDeParcelaQuePasa[];
  produccionEsperada: string | null;
  produccionEsperadaDelOrigen: string | null;
  observaciones: string | null;
  /** El servidor copia al ciclo nuevo la parte proporcional del presupuesto, en la misma transacción. */
  copiarPresupuesto: boolean;
}

const RUTA = '/cultivos/divisiones';

export class ApiDivisiones {
  constructor(private readonly http: ClienteHttp) {}

  /** Las divisiones donde el ciclo es el origen o el nuevo, con las anuladas. */
  listarDelCiclo(cicloId: string) {
    return this.http.obtener<Division[]>(RUTA, { cicloId, incluirAnuladas: 'true' });
  }

  dividir(cicloId: string, datos: DatosDeDivision) {
    return this.http.crear<Division>(`/cultivos/ciclos/${cicloId}/dividir`, datos);
  }

  anular(divisionId: string, motivo: string) {
    return this.http.crear<Division>(`${RUTA}/${divisionId}/anular`, { motivo });
  }
}

export const apiDivisiones = new ApiDivisiones(clienteHttp);
