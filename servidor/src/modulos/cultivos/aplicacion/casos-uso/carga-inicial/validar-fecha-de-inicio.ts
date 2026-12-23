import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { FechaDeInicioConCostosDeCultivos } from '../../../dominio/costos-antes-del-inicio.js';
import { FechaDeInicioConSaldosDeCultivos } from '../../../dominio/errores-de-saldo-inicial.js';
import type { FechaDeInicioContable } from '../../puertos/asignaciones.js';
import type { ConsultasDeCargaInicial } from '../../puertos/carga-inicial.js';

/** Lo que trae el aviso `empresas.fecha_de_inicio_por_cambiar`. */
export interface AvisoDeFechaDeInicio {
  empresaId: string;
  /** La fecha nueva, `AAAA-MM-DD`. */
  fechaDeInicio: string;
}

/**
 * Responde al aviso `empresas.fecha_de_inicio_por_cambiar`, que llega dentro de la transacción de Empresas (§8). El cambio
 * se rechaza si deja un saldo inicial con corte igual o posterior a la fecha nueva, o registros vigentes con costo antes
 * de ella (CU-9d). Si la contabilidad ya empezó antes de la fecha nueva, el mensaje lo dice.
 */
export class ValidarFechaDeInicioEnCultivos {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      consultas: ConsultasDeCargaInicial;
      fechaDeInicioContable: FechaDeInicioContable;
    },
  ) {}

  /**
   * @throws FechaDeInicioConSaldosDeCultivos si algún saldo inicial queda con un corte que no es anterior al inicio.
   * @throws FechaDeInicioConCostosDeCultivos si quedan costos antes del inicio.
   */
  ejecutar(operador: Operador, aviso: AvisoDeFechaDeInicio): Promise<void> {
    const enLaEmpresa = { ...operador, empresaId: aviso.empresaId };
    return this.dependencias.unidadDeTrabajo.ejecutar(enLaEmpresa, () => this.validar(enLaEmpresa, aviso));
  }

  private async validar(operador: Operador, { fechaDeInicio }: AvisoDeFechaDeInicio): Promise<void> {
    const { consultas, fechaDeInicioContable } = this.dependencias;
    const cantidad = await consultas.ciclosConCorteDesde(fechaDeInicio);
    if (cantidad > 0) throw new FechaDeInicioConSaldosDeCultivos(cantidad);
    const costos = await consultas.costosAntesDe(fechaDeInicio);
    if (costos.length === 0) return;
    const inicioContable = await fechaDeInicioContable.obtener(operador);
    throw new FechaDeInicioConCostosDeCultivos({ costos, fechaDeInicio, inicioContable });
  }
}
