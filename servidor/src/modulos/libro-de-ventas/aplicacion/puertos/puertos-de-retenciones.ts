import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ConstanciaRecibida } from '../../dominio/retenciones/constancia-recibida.js';
import type { ConfiguracionDeRetenciones } from '../../dominio/retenciones/configuracion-de-retenciones.js';
import type { ReglasDelMes } from '../../dominio/retenciones/mes-de-aplicacion.js';
import type { ImpuestoRetenido, ReglaDeRetencion } from '../../dominio/retenciones/reglas-de-retencion.js';
import type { RetencionRecibida } from '../../dominio/retenciones/retencion-recibida.js';

/** Lo que cambia al ajustar el monto de una retención (a mano o por una nota de crédito). */
export interface CambioDeMonto {
  monto: number;
  montoPropuesto: number;
  montoAntesDeNotas: number;
  motivoDelAjuste: string | null;
}

export interface DatosDeBajaGuardada {
  anuladoPor: string;
  motivo: string;
}

/** Las retenciones de la empresa en la transacción en curso; RLS limita todo a la empresa. */
export interface RepositorioDeRetenciones {
  agregar(retenciones: readonly RetencionRecibida[]): Promise<void>;
  /** Con `bloquear` toma la fila con `for update`: dos cambios a la vez no se pisan. */
  buscar(retencionId: string, bloquear: boolean): Promise<RetencionRecibida | null>;
  buscarVarias(ids: readonly string[], bloquear: boolean): Promise<RetencionRecibida[]>;
  /** Todas las del documento (vigentes y anuladas), de la primera a la última. */
  delDocumento(documentoId: string, bloquear: boolean): Promise<RetencionRecibida[]>;
  deLaConstancia(constanciaId: string): Promise<RetencionRecibida[]>;
  existeVigenteConLaRegla(documentoId: string, regla: ReglaDeRetencion): Promise<boolean>;
  /** Las vigentes y sin descontar de un cliente, de esos documentos (o todas las suyas si no se dan). */
  vigentesDelCliente(clienteId: string, documentoIds: readonly string[]): Promise<RetencionRecibida[]>;
  cambiarMonto(retencionId: string, cambio: CambioDeMonto): Promise<void>;
  anular(retencionId: string, baja: DatosDeBajaGuardada): Promise<void>;
  cambiarPeriodo(retencionId: string, periodo: string): Promise<void>;
  ponerConstancia(retencionId: string, datos: { constanciaId: string; periodo: string }): Promise<void>;
  soltarDeLaConstancia(constanciaId: string): Promise<void>;
  /** Si el cargo de la factura entró a la cartera ya sin ella (§24.10-L1). */
  seDescontoAlIngresar(retencionId: string): Promise<boolean>;
  marcarDescontada(retencionId: string, descuento: { cobroId: string; fecha: string } | null): Promise<void>;
  /** Borra las del documento (en cascada ya se borran con él; así queda a la vista de la auditoría). */
  eliminarDelDocumento(documentoId: string): Promise<void>;
}

/** Las constancias de la empresa en la transacción en curso. */
export interface RepositorioDeConstancias {
  agregar(constancia: ConstanciaRecibida): Promise<void>;
  buscar(constanciaId: string, bloquear: boolean): Promise<ConstanciaRecibida | null>;
  existeVigente(datos: { clienteId: string; impuesto: ImpuestoRetenido; numero: string }): Promise<boolean>;
  anular(constanciaId: string, baja: DatosDeBajaGuardada): Promise<void>;
  ponerArchivo(constanciaId: string, archivoId: string): Promise<void>;
  /** Borra las constancias que eran el propio documento y sus retenciones (al eliminar una factura especial). */
  eliminarLasDelDocumento(constanciaIds: readonly string[]): Promise<void>;
}

export interface FiltroDeRetenciones {
  documentoId?: string;
  clienteId?: string;
  /** Cualquier fecha del mes: se filtra por ese período de aplicación. */
  periodo?: string;
  constancia?: 'con' | 'sin';
  estado?: 'vigente' | 'anulada' | 'todos';
}

export interface FiltroDeConstancias {
  clienteId?: string;
  impuesto?: ImpuestoRetenido;
  estado?: 'vigente' | 'anulada' | 'todos';
}

/** Lecturas para las pantallas: sin bloquear nada. */
export interface ConsultasDeRetenciones {
  listar(filtro: FiltroDeRetenciones): Promise<RetencionRecibida[]>;
  listarConstancias(filtro: FiltroDeConstancias): Promise<ConstanciaRecibida[]>;
  /** El archivo de la constancia (aunque esté anulada), o `null` si no tiene o no existe. */
  archivoDeLaConstancia(constanciaId: string): Promise<string | null>;
}

/** Las tasas y mínimos de las retenciones, leídos de la configuración de Libro de compras. */
export interface LectorDeConfiguracionDeRetenciones {
  paraEmpresa(operador: Operador): Promise<ConfiguracionDeRetenciones>;
}

/** En qué mes resta la empresa el IVA retenido, según su configuración; se lee en la transacción de quien pregunta. */
export interface LectorDelMesDeAplicacion {
  paraEmpresa(operador: Operador): Promise<ReglasDelMes>;
}
