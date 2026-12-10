import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Un renglón del presupuesto de un ciclo; el dinero viaja como texto. */
export interface RenglonDePresupuesto {
  id: string;
  cicloId: string;
  rubroId: string;
  rubroNombre: string;
  tipoDeLaborId: string | null;
  tipoDeLaborNombre: string | null;
  articuloId: string | null;
  articuloNombre: string | null;
  concepto: string;
  mes: string;
  cantidad: string | null;
  unidad: string | null;
  costoUnitario: string | null;
  monto: string;
}

/** Lo que se manda al guardar un renglón; sin monto, el servidor lo calcula con cantidad por costo unitario. */
export interface DatosDeRenglon {
  rubroId: string;
  tipoDeLaborId: string | null;
  articuloId: string | null;
  concepto: string;
  mes: string;
  cantidad: string | null;
  unidad: string | null;
  costoUnitario: string | null;
  monto: string | null;
}

const rutaDe = (cicloId: string) => `/cultivos/ciclos/${cicloId}/presupuesto`;

export class ApiPresupuesto {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel el presupuesto de un ciclo. */
  intercambioDe(cicloId: string) {
    return intercambioDe(this.http, rutaDe(cicloId));
  }

  listar(cicloId: string) {
    return this.http.obtener<RenglonDePresupuesto[]>(rutaDe(cicloId));
  }

  crear(cicloId: string, datos: DatosDeRenglon) {
    return this.http.crear<RenglonDePresupuesto>(rutaDe(cicloId), datos);
  }

  actualizar(cicloId: string, renglonId: string, datos: DatosDeRenglon) {
    return this.http.reemplazar<RenglonDePresupuesto>(`${rutaDe(cicloId)}/${renglonId}`, datos);
  }

  eliminar(cicloId: string, renglonId: string) {
    return this.http.eliminar(`${rutaDe(cicloId)}/${renglonId}`);
  }

  /** Suma los renglones de otro ciclo, con los meses corridos según las fechas de siembra. */
  copiar(cicloId: string, desdeCicloId: string) {
    return this.http.crear<RenglonDePresupuesto[]>(`${rutaDe(cicloId)}/copiar`, { desdeCicloId });
  }
}

export const apiPresupuesto = new ApiPresupuesto(clienteHttp);
