import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { FechaDeInicioConSaldosDeCultivos } from '../../../dominio/errores-de-saldo-inicial.js';
import type { ConsultasDeCargaInicial } from '../../puertos/carga-inicial.js';

/** Lo que trae el aviso `empresas.fecha_de_inicio_por_cambiar`. */
export interface AvisoDeFechaDeInicio {
  empresaId: string;
  /** La fecha nueva, `AAAA-MM-DD`. */
  fechaDeInicio: string;
}

/**
 * Responde al aviso `empresas.fecha_de_inicio_por_cambiar`, que llega dentro de la transacción de Empresas (§8). Con
 * ciclos cuyo saldo inicial tiene un corte igual o posterior a la fecha nueva, el cambio se rechaza: el corte siempre es
 * anterior al inicio.
 */
export class ValidarFechaDeInicioEnCultivos {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasDeCargaInicial },
  ) {}

  /** @throws FechaDeInicioConSaldosDeCultivos si algún saldo inicial queda con un corte que no es anterior al inicio. */
  ejecutar(operador: Operador, aviso: AvisoDeFechaDeInicio): Promise<void> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar({ ...operador, empresaId: aviso.empresaId }, async () => {
      const cantidad = await consultas.ciclosConCorteDesde(aviso.fechaDeInicio);
      if (cantidad > 0) throw new FechaDeInicioConSaldosDeCultivos(cantidad);
    });
  }
}
