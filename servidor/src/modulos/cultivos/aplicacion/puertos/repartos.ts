import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Reparto, RepartoId } from '../../dominio/reparto.js';
import type { AvisoDeReparto, FiltrosDeRepartos, RepartoDto } from '../dto/reparto.dto.js';

/** Guarda y recupera los repartos. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeRepartos {
  /** El reparto con sus líneas y su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: RepartoId): Promise<Reparto | null>;
  /** Guarda el reparto y sus líneas. */
  agregar(reparto: Reparto): Promise<void>;
  /** Guarda la anulación (lo único que cambia de un reparto registrado). */
  guardarAnulacion(reparto: Reparto): Promise<void>;
  /** Si ya hay un reparto vigente (o de cierre) de la localidad en el mes. */
  existeVigente(filtro: { localidadId: string; mes: string; deCierre: boolean }): Promise<boolean>;
}

/** Lecturas para pantallas, con el dinero completo (todas exigen `costos.ver`). */
export interface ConsultasDeRepartos {
  listar(filtros: FiltrosDeRepartos): Promise<RepartoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  obtener(repartoId: string): Promise<RepartoDto>;
}

/** La bolsa común de una localidad: lo asignado sin ciclo menos lo repartido. */
export interface BolsaDeLaLocalidad {
  /** Toma el candado de la bolsa hasta el fin de la transacción: dos repartos o asignaciones no pasan del saldo. */
  bloquear(localidadId: string): Promise<void>;
  /** Lo asignado a la bolsa hasta `hasta` (todo si es nulo) menos lo ya repartido, en centavos. */
  saldoCentavos(localidadId: string, hasta: string | null): Promise<number>;
  /** Si hay un reparto vigente de la localidad cuyo mes (primer día) es igual o posterior a `mes`. */
  hayRepartosDesde(localidadId: string, mes: string): Promise<boolean>;
}

/** Una labor con jornales de Cultivos de un día que la planilla también pagó como trabajo común. */
export interface LaborRepetidaEnLaBolsa {
  numero: string;
  fecha: string;
}

export interface JornalesRepetidos {
  /** Las del trabajo común cargado hasta `hasta` que todavía no se repartió; vacía con Planilla apagada. */
  porRepartir(operador: Operador, bolsa: { localidadId: string; hasta: string }): Promise<LaborRepetidaEnLaBolsa[]>;
}

/** Un ciclo en marcha en el mes, tal como está guardado. */
export interface CicloEnMarcha {
  cicloId: string;
  codigo: string;
  asociadoACicloId: string | null;
  /** La siembra real o, si todavía no hay, la planeada: desde cuándo cuenta para el reparto. */
  fechaDeSiembra: string;
  parcelas: Array<{ parcelaId: string; areaSembradaM2: string; factorDeOcupacion: string }>;
}

export interface CiclosParaRepartir {
  /** Los ciclos `en_curso` de la localidad que empezaron a más tardar el último día del mes, con el área de cada parcela. */
  enMarcha(localidadId: string, mes: string): Promise<CicloEnMarcha[]>;
}

export interface SuperficieDeReparto {
  /** La tierra cultivable de la finca en la fecha, en centésimas de m²; un terreno y sus divisiones no se suman. */
  centesimas: number;
  /** Lo que Parcelas pide revisar de sus medidas; no impide repartir. */
  avisos: AvisoDeReparto[];
}

/** La superficie útil cultivable de la localidad, por Parcelas (`parcelas.superficie_cultivable_de_la_finca`). */
export interface SuperficieUtilDeLaFinca {
  consultar(operador: Operador, entrada: { localidadId: string; fecha: string }): Promise<SuperficieDeReparto>;
}

export type BaseConfigurada = 'superficie_util_por_dias' | 'solo_sembrado';

/** La base de reparto que eligió la empresa (`cultivos.reparto.base`). */
export interface ConfiguracionDeReparto {
  base(operador: Operador): Promise<BaseConfigurada>;
}

/** Qué repartos de la bolsa no incluyeron a un ciclo (para avisar de una formación que se reabre). */
export interface RepartosSinElCiclo {
  /** Los meses (primer día, de menor a mayor) de repartos vigentes de la localidad, del mes de `desde` al de `hasta`, sin línea para el ciclo. */
  mesesSinElCiclo(entrada: { localidadId: string; cicloId: string; desde: string; hasta: string }): Promise<string[]>;
}
