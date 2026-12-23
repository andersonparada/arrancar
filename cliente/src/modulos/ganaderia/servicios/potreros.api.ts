import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Lo que Ganadería sabe de una parcela usada como potrero. */
export interface DatosDePotrero {
  tipoDePasto: string | null;
  fuenteDeAgua: string | null;
  capacidadUa: string | null;
  diasDeDescanso: number | null;
  observaciones: string | null;
}

/** Potrero tal como lo manda el servidor: lo de Parcelas, lo ganadero y los animales que tiene hoy. */
export interface Potrero extends DatosDePotrero {
  parcelaId: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  localidadId: string;
  localidadNombre: string;
  superficieUtilM2: string | null;
  cabezas: number;
  unidadesAnimal: number;
  /** UA por hectárea de superficie útil; nula si la parcela no la tiene medida. */
  cargaUaPorHa: number | null;
  /** Con uso Pastoreo vigente, con animales o con datos de potrero: la lista muestra estas primero. */
  dePastoreo: boolean;
}

const RUTA = '/ganaderia/potreros';

export class ApiPotreros {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo exportar: el potrero nace con su parcela. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Potrero[]>(RUTA);
  }

  guardar(parcelaId: string, datos: DatosDePotrero) {
    return this.http.reemplazar<Potrero>(`${RUTA}/${parcelaId}`, datos);
  }
}

export const apiPotreros = new ApiPotreros(clienteHttp);
