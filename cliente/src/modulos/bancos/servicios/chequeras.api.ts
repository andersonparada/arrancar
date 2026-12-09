import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { ClaveDePlantilla, FormatoDeLaChequeraDetalle, PruebaDeAlineacion } from './tipos-de-formatos-de-cheque';

/** Chequera tal como la manda el servidor, con el conteo de sus cheques por estado. */
export interface Chequera {
  id: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  serie: string | null;
  desde: number;
  hasta: number;
  activa: boolean;
  /** La chequera de la carga inicial: junta los cheques en circulación al corte; no se emite ni se inactiva. */
  deApertura: boolean;
  disponibles: number;
  emitidos: number;
  anulados: number;
  /** Con qué se imprimen sus cheques: un formato de la cuenta o una plantilla de fábrica; los dos `null` si todavía no tiene. */
  formatoDeChequeId: string | null;
  formatoNombre: string | null;
  plantillaDeCheque: ClaveDePlantilla | null;
  /** Si lleva un ajuste fino propio de posiciones (el detalle está en `formato`). */
  tieneAjusteFino?: boolean;
}

/** Lo que se elige al asignar el formato: una de las dos cosas, o ninguna. */
export interface FormatoDeChequera {
  formatoDeChequeId: string | null;
  plantillaDeCheque: ClaveDePlantilla | null;
  /** El ajuste fino completo (solo posiciones); `{}` lo quita; sin él se conserva el que tenía si sigue cabiendo. */
  ajuste?: Record<string, unknown>;
}

/** La chequera tras asignarle el formato; dice si cambiar de base le vació el ajuste fino. */
export type ChequeraConAviso = Chequera & { ajusteFinoVaciado?: boolean };

export type DatosChequera = Pick<Chequera, 'serie' | 'desde' | 'hasta'>;

const RUTA = '/bancos/chequeras';

/** Chequeras: su propia pantalla de administración (con Excel), y también se crean desde la ficha de la cuenta. */
export class ApiChequeras {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  /** Todas las chequeras de la empresa, opcionalmente de una cuenta. */
  listar(cuentaBancariaId?: string | null) {
    return this.http.obtener<Chequera[]>(RUTA, cuentaBancariaId ? { cuentaBancariaId } : undefined);
  }

  listarDeLaCuenta(cuentaBancariaId: string) {
    return this.http.obtener<Chequera[]>(`/bancos/cuentas-bancarias/${cuentaBancariaId}/chequeras`);
  }

  crear(cuentaBancariaId: string, datos: DatosChequera) {
    return this.http.crear<Chequera>(`/bancos/cuentas-bancarias/${cuentaBancariaId}/chequeras`, datos);
  }

  inactivar(id: string) {
    return this.http.crear<Chequera>(`${RUTA}/${id}/inactivar`);
  }

  reactivar(id: string) {
    return this.http.crear<Chequera>(`${RUTA}/${id}/reactivar`);
  }

  /** Con qué formato se imprimen sus cheques (pide `bancos.chequeras.editar`). */
  asignarFormato(id: string, formato: FormatoDeChequera) {
    return this.http.modificar<ChequeraConAviso>(`${RUTA}/${id}/formato`, formato);
  }

  /** Las tres capas del formato, lo que se imprime y si está probado (pide `bancos.chequeras.ver`). */
  formato(id: string) {
    return this.http.obtener<FormatoDeLaChequeraDetalle>(`${RUTA}/${id}/formato`);
  }

  /** La hoja de prueba con las tres capas (pide además `bancos.formatos-de-cheque.ver`). */
  prueba(id: string) {
    return this.http.obtener<PruebaDeAlineacion>(`${RUTA}/${id}/prueba`);
  }

  /** «La prueba quedó alineada»: se confirma con la huella de la hoja impresa. */
  marcarProbado(id: string, huella: string) {
    return this.http.crear<Chequera>(`${RUTA}/${id}/probado`, { huella });
  }
}

export const apiChequeras = new ApiChequeras(clienteHttp);
