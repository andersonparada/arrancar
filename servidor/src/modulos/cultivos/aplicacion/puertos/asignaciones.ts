import type { UnidadDeArticulo } from '../../dominio/reglas-de-articulo-de-renta.js';
import type { RentaDelContrato } from '../../dominio/vida-de-renta.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Asignacion, AsignacionId, OrigenDeCompra } from '../../dominio/asignacion.js';
import type {
  AsignacionDto,
  FiltrosDeAsignaciones,
  FiltrosPorAsignar,
  LineaLeidaPorAsignar,
  MovimientoPorAsignarDto,
} from '../dto/asignacion.dto.js';

/** Guarda y recupera las asignaciones. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeAsignaciones {
  /** La asignación con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: AsignacionId): Promise<Asignacion | null>;
  agregar(asignacion: Asignacion): Promise<void>;
  /** Guarda la anulación (lo único que cambia de una asignación registrada). */
  guardarAnulacion(asignacion: Asignacion): Promise<void>;
  /**
   * Toma hasta el fin de la transacción el candado de las rentas de un contrato: quien devenga y quien anula, termina o
   * edita el contrato (`RechazarCambioDeContrato`) se esperan, y el segundo ve lo que dejó el primero.
   */
  bloquearRentasDelContrato(contratoId: string): Promise<void>;
  /** Hay una renta vigente de ese contrato en ese mes (primer día) y destino (el ciclo, o la localidad de la bolsa). */
  existeRentaVigente(renta: {
    contratoId: string;
    mes: string;
    cicloId: string | null;
    localidadId: string;
  }): Promise<boolean>;
  /** La cantidad ya devengada (vigente) de ese contrato en ese mes (primer día), sumando todos los destinos. */
  cantidadDevengadaEnPeriodo(renta: { contratoId: string; desde: string; hasta: string }): Promise<string>;
  /** Las rentas vigentes del contrato en todos sus destinos, con las fechas y parcelas del ciclo donde cayeron. */
  rentasDelContrato(contratoId: string): Promise<RentaDelContrato[]>;
  /** El artículo de su última renta entregada, contando lo que devengaron los cierres vigentes; nulo si no hay. */
  ultimoArticuloDelContrato(contratoId: string): Promise<string | null>;
}

/** Lecturas para pantallas, con el dinero completo (todas exigen `costos.ver`). */
export interface ConsultasDeAsignaciones {
  listar(filtros: FiltrosDeAsignaciones): Promise<AsignacionDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(asignacionId: string): Promise<AsignacionDto>;
}

/** Lo que dice el módulo dueño de la línea del libro o del movimiento de Bancos que se quiere asignar. */
export interface OrigenLeido {
  origen: OrigenDeCompra;
  /** La línea o el movimiento. */
  id: string;
  /** El documento de la línea; nulo en un movimiento. */
  documentoId: string | null;
  /** El concepto de gasto de la línea o el bancario del movimiento. */
  conceptoId: string;
  fecha: string;
  /** Lo que costó: `costoDeLinea` de la línea o el monto del egreso, en centavos. */
  costoCentavos: number;
  /** La parte del costo de la línea que es IVA no acreditable (0 en un movimiento de Bancos). */
  ivaNoAcreditableCentavos: number;
  /** Por qué no se puede asignar (inventario, activo fijo, anulado, no es un egreso…); nulo si se puede. */
  noAsignableMotivo: string | null;
  conceptoNoAsignable: boolean;
  pagaJornales: boolean;
  localidadId: string | null;
  /** El documento no es una factura (recibo): el costo no es deducible sin Factura Especial. */
  sinFactura: boolean;
}

/** El libro y Bancos son de otros módulos: Cultivos los lee por la RLS de la empresa y solo asigna. */
export interface OrigenesDeCosto {
  /** @returns `null` si no existe o el operador no lo ve. */
  leer(origen: OrigenDeCompra, id: string): Promise<OrigenLeido | null>;
  /**
   * Toma el candado de la línea o del movimiento hasta el fin de la transacción: la suma de lo asignado no puede pasar
   * de su costo aunque dos personas asignen a la vez (candado consultivo y `for share` de su documento).
   */
  bloquear(origen: OrigenDeCompra, id: string): Promise<void>;
  /** Lo asignado en vigente, en centavos, sin la RLS de localidades (otro operador pudo asignar a otra localidad). */
  asignadoVigente(origen: OrigenDeCompra, id: string): Promise<number>;
  /** El IVA no acreditable de esa línea que ya llevan sus asignaciones vigentes, con la misma visión. */
  ivaAsignadoVigente(lineaId: string): Promise<number>;
}

/** La bandeja «Por asignar»: lo que el libro y Bancos tienen y todavía no se ha cargado a la producción. */
export interface ConsultasPorAsignar {
  lineas(filtros: FiltrosPorAsignar): Promise<LineaLeidaPorAsignar[]>;
  movimientos(filtros: FiltrosPorAsignar): Promise<MovimientoPorAsignarDto[]>;
}

/** Cuántas asignaciones vigentes tiene algo del libro o de Bancos, por funciones que no dependen de la localidad. */
export interface ContadorDeAsignaciones {
  deLinea(lineaId: string): Promise<number>;
  deDocumento(documentoId: string): Promise<number>;
  deMovimiento(movimientoId: string): Promise<number>;
}

/** El primer día abierto desde una fecha, según Contabilidad (período) e Inventarios (mes). */
export interface FechasAbiertas {
  /** `null` si la fecha ya está abierta en ambos. */
  primerDiaAbierto(operador: Operador, fecha: string): Promise<string | null>;
}

/** Desde cuándo lleva la empresa su contabilidad (Contabilidad lo responde por el mediador); `null` si está apagada o sin inicio. */
export interface FechaDeInicioContable {
  obtener(operador: Operador): Promise<string | null>;
}

/** Lo que la empresa fijó para los avisos de sus asignaciones (`cultivos.asignaciones.*`). */
export interface ConfiguracionDeAsignaciones {
  /** Si se avisa al asignar un costo cuyo documento de origen es anterior al inicio de la contabilidad. */
  avisarOrigenAnteriorAlInicio(operador: Operador): Promise<boolean>;
}

/** Lo que una asignación comprueba de otros registros de la empresa. */
export interface ReferenciasDeAsignaciones {
  rubroActivo(rubroId: string): Promise<boolean>;
  /** La localidad existe y el operador la ve. */
  localidadVisible(localidadId: string): Promise<boolean>;
  /** El artículo existe en la empresa. */
  articuloExiste(articuloId: string): Promise<boolean>;
  /** La unidad de medida del artículo (nombre y símbolo); nulo si no existe. */
  unidadDelArticulo(articuloId: string): Promise<UnidadDeArticulo | null>;
}
