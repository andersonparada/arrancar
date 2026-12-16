import type { ReciboCalculado } from '../../dominio/calculo/salida.js';
import type { ReciboAjustado, LineaGuardada } from '../../dominio/ajuste-de-linea.js';
import type { LineaParaElEvento } from '../../dominio/eventos-de-planilla.js';
import type { NumeracionDePlanilla, TotalesDePlanilla } from '../../dominio/planilla.js';
import type { CostoDeRecibo } from '../../dominio/reparto-de-costo.js';
import type { VistaDeMontos } from '../dto/planilla.dto.js';
import type { CambioDeLaFicha, ReciboDto } from '../dto/recibo.dto.js';
import type { PersonaParaCalcular, PlanillaParaLeer } from './puertos-de-calculo.js';

/** Un recibo calculado con su numeración y su costo, listo para guardar. */
export interface ReciboParaGuardar {
  persona: Pick<
    PersonaParaCalcular,
    'trabajadorId' | 'relacionId' | 'condicionId' | 'grupoDePagoId' | 'localidadId' | 'departamentoId'
  >;
  numeracion: NumeracionDePlanilla;
  recibo: ReciboCalculado;
  costo: CostoDeRecibo;
}

/** Un recibo guardado con sus líneas, para ajustarlo. */
export interface ReciboConLineas {
  reciboId: string;
  trabajadorId: string;
  lineas: LineaGuardada[];
}

/** Guarda los recibos de una planilla. Los disparadores de la base protegen los de una planilla aprobada. */
export interface RepositorioDeRecibos {
  /** La numeración que cada persona ya tenía en esta planilla (al recalcular se conserva). */
  numerosDeLaPlanilla(planillaId: string): Promise<Map<string, NumeracionDePlanilla>>;
  /** Reemplaza todos los recibos de la planilla (con sus líneas y costos) y deja tomadas sus novedades. */
  reemplazar(planilla: PlanillaParaLeer, datos: { recibos: ReciboParaGuardar[]; novedadIds: string[] }): Promise<void>;
  /** @throws LineaNoEncontrada si el recibo no es de la planilla. */
  buscarConLineas(planillaId: string, reciboId: string): Promise<ReciboConLineas>;
  /** Guarda el recibo ajustado: reescribe sus líneas, las bases, los totales y el aviso del salario mínimo. */
  guardarAjuste(reciboId: string, ajuste: ReciboAjustado): Promise<void>;
  /** Cuántas líneas de la planilla se ajustaron a mano (recalcular las descarta). */
  contarAjustes(planillaId: string): Promise<number>;
  /** Marca los recibos como no vigentes (se anuló la planilla) y deja libres sus novedades. */
  invalidar(planillaId: string): Promise<void>;
}

export interface ConsultasDeRecibos {
  listar(planillaId: string): Promise<ReciboDto[]>;
  /** La suma de los recibos que el usuario ve, con dos decimales. */
  totales(planillaId: string): Promise<TotalesDePlanilla>;
  /** Todas las líneas de la planilla con el destino de su costo, para armar los eventos (aprobar y anular). */
  lineasParaElEvento(planillaId: string): Promise<LineaParaElEvento[]>;
}

export interface ConteoDeHallazgos {
  recibosBajoElMinimo: number;
  recibosSinDocumentoExcedido: number;
  /** Recibos con una línea de embargo fijada a mano por encima del tope de la ley (impiden aprobar). */
  recibosConEmbargoFijadoSobreElTope: number;
}

/** Lo que la ficha y la aprobación preguntan de los recibos de una planilla. */
export interface ConsultasDeAprobacion {
  /** Quienes intervinieron en la planilla (S1). */
  intervinientes(planillaId: string): Promise<Set<string>>;
  /** Cuántos recibos tienen los avisos `salario_bajo_el_minimo` y `dias_sin_dpi_excedidos`. */
  hallazgos(planillaId: string): Promise<ConteoDeHallazgos>;
  /** ¿El usuario ve todos los recibos de la planilla? (la base los cuenta sin limitar por alcance). */
  veTodosLosRecibos(planillaId: string): Promise<boolean>;
  /** ¿Algún recibo de la planilla tiene un pago vigente? Con pagos no se anula (PL-9). */
  tienePagosVigentes(planillaId: string): Promise<boolean>;
  /** ¿La declaración del IGSS de ese mes (primer día) está presentada o pagada? Entonces el mes está bloqueado (PL-10). */
  mesDeIgssPresentado(mes: string): Promise<boolean>;
}

/** Los cambios que cuentan para quien aprueba (S1): altas, salario, cuenta, novedades de monto y ajustes. */
export interface ConsultasDeCambios {
  /**
   * Desde la última planilla aprobada del grupo; `desde` es cuándo se aprobó, o `null` si no hay. Sin ver montos no se
   * entregan los cambios de salario ni de cuenta (recursos sensibles de la auditoría).
   */
  desdeLaUltimaAprobada(
    planilla: { planillaId: string; grupoDePagoId: string },
    trabajadorIds: string[],
    vista: VistaDeMontos,
  ): Promise<{ desde: string | null; cambios: CambioDeLaFicha[] }>;
}
