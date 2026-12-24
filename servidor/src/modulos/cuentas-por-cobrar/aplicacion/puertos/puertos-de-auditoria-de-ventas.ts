import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import type { EntradaDeAuditoria, VentanaDeFuncion } from '../../dominio/reportes-de-ventas/auditoria.js';

export interface FiltroDeAuditoriaDeVentas extends Rango {
  usuarioId?: string | undefined;
  cajaId?: string | undefined;
  accion?: string | undefined;
  recurso?: string | undefined;
  /** Sin ver todas las cajas: solo lo de las suyas y lo que hizo quien pide. */
  soloDe?: string | undefined;
  /** Los permisos de quien pide que abren el contenido de los recursos sensibles. */
  permisos: ReadonlySet<string>;
}

export interface ConsultasDeAuditoriaDeVentas {
  /** Las entradas de la empresa en el período, de la más reciente a la más antigua. */
  entradas(filtro: FiltroDeAuditoriaDeVentas): Promise<EntradaDeAuditoria[]>;
  /** Las veces que se apagó una función, hasta la fecha, con lo vendido en cada una. */
  ventanas(rango: Rango): Promise<VentanaDeFuncion[]>;
}
