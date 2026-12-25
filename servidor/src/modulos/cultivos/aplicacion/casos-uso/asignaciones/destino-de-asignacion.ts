import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrigenDeCompra } from '../../../dominio/asignacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { AsignacionInvalida } from '../../../dominio/errores-de-asignaciones.js';
import { fechaDeAsignacion, type FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { enDiaMesAnio } from '../../../dominio/subproducto-tras-cierre.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import type { OrigenLeido } from '../../puertos/asignaciones.js';
import type { DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

type Piezas = Pick<DependenciasDeAsignaciones, 'ciclos' | 'referencias' | 'fechas' | 'fechaDeInicio'>;

function mensajeDeOrigenAnterior(origen: OrigenDeCompra, inicio: string): string {
  if (origen === 'movimiento_bancario')
    return `Este pago es de antes del inicio de la empresa (${enDiaMesAnio(inicio)}). Su costo va en el saldo inicial del ciclo.`;
  return (
    `Esta compra es de antes del inicio de la empresa (${enDiaMesAnio(inicio)}). Si su costo ya está en el saldo ` +
    'inicial de la siembra, márquela como ya contada. Si faltaba, corrija primero el saldo inicial y después márquela.'
  );
}

/** A dónde va un costo: el ciclo (o la bolsa común de una localidad), su rubro y su fecha contable. */
export class DestinoDeAsignacion {
  constructor(private readonly piezas: Piezas) {}

  /** El ciclo (abierto y bloqueado) o la bolsa común de una localidad que el operador ve. */
  async destino(solicitud: {
    cicloId: string | null;
    localidadId: string | null;
  }): Promise<{ ciclo: Ciclo | null; localidadId: string }> {
    if (solicitud.cicloId) {
      const ciclo = await cicloAbiertoParaLabores(this.piezas.ciclos, solicitud.cicloId);
      return { ciclo, localidadId: ciclo.instantanea().localidadId };
    }
    if (!solicitud.localidadId) throw new AsignacionInvalida('Indique el ciclo o la localidad de la bolsa común.');
    if (!(await this.piezas.referencias.localidadVisible(solicitud.localidadId)))
      throw new RecursoNoEncontrado('La localidad');
    return { ciclo: null, localidadId: solicitud.localidadId };
  }

  async exigirRubro(rubroId: string): Promise<void> {
    if (!(await this.piezas.referencias.rubroActivo(rubroId))) throw new RecursoNoEncontrado('El rubro');
  }

  /**
   * Manda la fecha real del origen, no la movida: con el primer mes cerrado, una compra de antes del inicio pasaría y su
   * costo contaría dos veces (CU-5g).
   */
  async exigirOrigenDesdeElInicio(operador: Operador, origen: Pick<OrigenLeido, 'origen' | 'fecha'>): Promise<void> {
    const inicio = await this.piezas.fechaDeInicio.obtener(operador);
    if (inicio === null || origen.fecha >= inicio) return;
    throw new AsignacionInvalida(mensajeDeOrigenAnterior(origen.origen, inicio));
  }

  /** Un costo anterior a la fecha de inicio de la empresa contaría dos veces: el saldo inicial del ciclo ya lo cubre. */
  async exigirDespuesDelInicio(operador: Operador, fecha: string): Promise<void> {
    const inicio = await this.piezas.fechaDeInicio.obtener(operador);
    if (inicio !== null && fecha < inicio)
      throw new AsignacionInvalida(
        `El costo no puede ser anterior a la fecha de inicio de la empresa (${inicio}): el saldo inicial ya lo cubre.`,
      );
  }

  /** La fecha contable: la del origen, sin pasar del cierre del ciclo y movida al primer día abierto si su período cerró. */
  async fecha(
    operador: Operador,
    entrada: { fechaDelOrigen: string; ciclo: Ciclo | null },
  ): Promise<FechaDeAsignacion> {
    const { fechaDelOrigen, ciclo } = entrada;
    const cierreDelCiclo = ciclo?.instantanea().fechaDeCierre ?? null;
    const abierto = await this.piezas.fechas.primerDiaAbierto(operador, fechaDelOrigen);
    return fechaDeAsignacion({ fechaDelOrigen, cierreDelCiclo, primerDiaAbierto: abierto });
  }
}
