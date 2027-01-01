import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import type { CuerpoDeReporte } from '../../dominio/reportes-de-ventas/reporte.js';
import type { FiltroDeClase } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { EstadoDeControl } from '../../dominio/reportes-de-ventas/de-control.js';

/** Lo que se puede pedir a un reporte de ventas; cada uno usa solo lo suyo. */
export interface SolicitudDeReporte {
  desde?: string | undefined;
  hasta?: string | undefined;
  cajaId?: string | undefined;
  formaId?: string | undefined;
  vendedorId?: string | undefined;
  usuarioId?: string | undefined;
  clase?: FiltroDeClase | undefined;
  estado?: EstadoDeControl | undefined;
  tipo?: string | undefined;
  accion?: string | undefined;
  recurso?: string | undefined;
  anio?: number | undefined;
  /** Excel no tiene tope de líneas. */
  sinTope?: boolean;
}

export interface PedidoDeReporte {
  operador: Operador;
  solicitud: SolicitudDeReporte;
  /** En un reporte a la fecha, de hoy a hoy; al corte, esa fecha dos veces. */
  rango: Rango;
  hoy: string;
  /** Si quien pide tiene ese permiso de Ventas y cobros (sin el prefijo del módulo). */
  puede: (permiso: string) => boolean;
  /** Si la cuenta tiene encendido ese módulo. */
  estaEncendido: (modulo: string) => Promise<boolean>;
}

export interface OtroAlcance {
  modulo: string;
  recurso: string;
  aviso: string;
  /** Si solo importa a quien tiene ese permiso (sin el prefijo del módulo): lo que depende de él no le sale a otro. */
  soloCon?: string;
}

/** La estrategia de un reporte: cómo se llama, qué pide y cómo se arma. El caso de uso pone lo común. */
export interface DefinicionDeReporte {
  /** El último tramo de su ruta. */
  ruta: string;
  titulo: string;
  /** `al-corte`: una sola fecha, la de `hasta`. */
  periodo: 'rango' | 'al-dia' | 'al-corte';
  /** El módulo sin el cual el reporte no existe. */
  requiereModulo?: string;
  /** Permiso que además pide el reporte entero. */
  permiso?: string;
  /** El permiso de la ruta, si no es el de ver los reportes de ventas (la auditoría tiene el suyo, §15.5). */
  permisoDeLaRuta?: string;
  /** Si el resultado no depende de las cajas que ve quien pide, nunca sale PARCIAL. */
  siempreCompleto?: boolean;
  /** Otro alcance, además del de cajas, sin el cual el resultado sale PARCIAL si su módulo está encendido. */
  otroAlcance?: OtroAlcance;
  armar(pedido: PedidoDeReporte): Promise<CuerpoDeReporte>;
}
