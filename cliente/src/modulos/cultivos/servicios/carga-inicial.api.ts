import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface RenglonDeSaldo {
  rubroId: string;
  rubroNombre: string;
  monto: string;
}

/** Una compra de antes de empezar que ya se cargó aparte, al ciclo o a la bolsa común de su localidad. */
export interface CompraAnterior {
  asignacionId: string;
  anio: number;
  numero: number;
  destino: 'ciclo' | 'bolsa';
  fechaDelOrigen: string;
  fecha: string;
  rubroId: string;
  rubroNombre: string;
  monto: string;
}

export interface ResumenDeCompras {
  cantidad: number;
  total: string;
}

/** Lo gastado en un ciclo antes de empezar y, si no se puede cambiar, por qué. */
export interface SaldoInicialDelCiclo {
  cicloId: string;
  fechaDeInicio: string | null;
  corteEsperado: string | null;
  saldo: { fechaDeCorte: string; total: string; renglones: RenglonDeSaldo[] } | null;
  comprasAnteriores: CompraAnterior[];
  resumenDeCompras: { ciclo: ResumenDeCompras; bolsa: ResumenDeCompras };
  impedimento: { codigo: string; mensaje: string } | null;
}

export interface DatosDeSaldo {
  fechaDeCorte: string;
  renglones: { rubroId: string; monto: string }[];
}

/** Lo que responde cargar o corregir: avisos para no contar dos veces el mismo gasto. */
export interface SaldoGuardado {
  avisos: { codigo: string; mensaje: string }[];
}

export interface ActivoLigable {
  id: string;
  codigo: string;
  descripcion: string;
}

/** Lo que se puede hacer con una plantación que ya producía al empezar. */
export interface CargaDePlantacion {
  plantacionId: string;
  fechaDeInicio: string | null;
  ligada: boolean;
  puedeLigar: boolean;
  puedeDesligar: boolean;
  motivoSinLigar: { codigo: string; mensaje: string } | null;
  activos: ActivoLigable[] | null;
}

const rutaDeSaldo = (cicloId: string) => `/cultivos/ciclos/${cicloId}/saldo-inicial`;
const rutaDePlantacion = (id: string) => `/cultivos/plantaciones/${id}`;

export class ApiCargaInicialDeCultivos {
  constructor(private readonly http: ClienteHttp) {}

  saldo(cicloId: string) {
    return this.http.obtener<SaldoInicialDelCiclo>(rutaDeSaldo(cicloId));
  }

  cargar(cicloId: string, datos: DatosDeSaldo) {
    return this.http.crear<SaldoGuardado>(rutaDeSaldo(cicloId), datos);
  }

  corregir(cicloId: string, datos: DatosDeSaldo & { motivo: string }) {
    return this.http.crear<SaldoGuardado>(`${rutaDeSaldo(cicloId)}/corregir`, datos);
  }

  quitar(cicloId: string, motivo: string) {
    return this.http.crear(`${rutaDeSaldo(cicloId)}/anular`, { motivo });
  }

  deLaPlantacion(id: string) {
    return this.http.obtener<CargaDePlantacion>(`${rutaDePlantacion(id)}/carga-inicial`);
  }

  ligarActivo(id: string, datos: { activoFijoId: string; fechaDeInicioDeProduccion: string }) {
    return this.http.crear(`${rutaDePlantacion(id)}/ligar-activo`, datos);
  }

  desligarActivo(id: string, motivo: string) {
    return this.http.crear(`${rutaDePlantacion(id)}/desligar-activo`, { motivo });
  }
}

export const apiCargaInicialDeCultivos = new ApiCargaInicialDeCultivos(clienteHttp);
