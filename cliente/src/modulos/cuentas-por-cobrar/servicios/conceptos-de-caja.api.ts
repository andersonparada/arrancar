import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Concepto de caja tal como lo manda el servidor. */
export interface ConceptoDeCaja {
  id: string;
  nombre: string;
  tipo: 'ingreso' | 'gasto';
  activo: boolean;
}

export type DatosConceptoDeCaja = Omit<ConceptoDeCaja, 'id'>;

const RUTA = '/cuentas-por-cobrar/conceptos-de-caja';

export class ApiConceptosDeCaja {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<ConceptoDeCaja[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<ConceptoDeCaja>(`${RUTA}/${id}`);
  }

  crear(datos: DatosConceptoDeCaja) {
    return this.http.crear<ConceptoDeCaja>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosConceptoDeCaja) {
    return this.http.reemplazar<ConceptoDeCaja>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiConceptosDeCaja = new ApiConceptosDeCaja(clienteHttp);
