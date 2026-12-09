import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type CategoriaToxicologica = 'ia' | 'ib' | 'ii' | 'iii' | 'iv' | 'u';

/** Lo que se guarda de un insumo; lo vacío viaja como `null` y la dosis como texto. */
export interface DatosDeInsumo {
  ingredienteActivo: string | null;
  registro: string | null;
  diasDeCarencia: number | null;
  diasDeReingreso: number | null;
  categoriaToxicologica: CategoriaToxicologica | null;
  dosisPorHectarea: string | null;
}

/** Datos agronómicos de un insumo tal como los manda el servidor. */
export interface DatosDeInsumoRegistrados extends DatosDeInsumo {
  articuloId: string;
  articuloNombre: string;
}

const RUTA = '/cultivos/datos-de-insumos';

export class ApiDatosDeInsumos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<DatosDeInsumoRegistrados[]>(RUTA);
  }

  /** Crea los datos del insumo o reemplaza los que tenía. */
  guardar(articuloId: string, datos: DatosDeInsumo) {
    return this.http.reemplazar<DatosDeInsumoRegistrados>(`${RUTA}/${articuloId}`, datos);
  }
}

export const apiDatosDeInsumos = new ApiDatosDeInsumos(clienteHttp);
