import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldosDeAuxiliares } from '../../../../core/contratos/contabilidad.contratos.js';
import type { SaldosDeCultivos } from '../../puertos/carga-inicial.js';
import type { PermisosDelOperador } from '../../puertos/reapertura-de-activos-fijos.js';

/**
 * Responde la pregunta `contabilidad.saldos_de_auxiliares` con lo que el auxiliar de costos lleva a la fecha: el cultivo en
 * proceso y las plantaciones en formación por cultivo, y la bolsa común por localidad. Los jornales por pagar, las cargas y
 * la renta en especie por pagar no son de auxiliar: los cancela otro módulo y la apertura los toma de la partida manual.
 * Sirve igual para la apertura (el día anterior al inicio) y para las cuadraturas; corre en la transacción de quien pregunta.
 * Sin `cultivos.costos.ver` la respuesta se marca `montosReservados`: Contabilidad no muestra el saldo neto de Cultivos
 * (S-3), pero el asiento de apertura lleva siempre los montos completos.
 */
export class ResponderSaldosDeAuxiliaresDeCultivos {
  constructor(private readonly dependencias: { saldos: SaldosDeCultivos; permisos: PermisosDelOperador }) {}

  async ejecutar(operador: Operador, { fecha }: { fecha: string }): Promise<SaldosDeAuxiliares> {
    const { saldos, permisos } = this.dependencias;
    const delAuxiliar = await saldos.hasta(fecha);
    return {
      nombreDelModulo: 'Cultivos',
      lineas: delAuxiliar
        .filter(({ montoCentavos }) => montoCentavos !== 0)
        .map(({ rol, llave, etiqueta, montoCentavos }) => ({ rol, llave, terceroId: null, montoCentavos, etiqueta })),
      pendientes: [],
      montosReservados: !(await permisos.tiene(operador, 'cultivos.costos.ver')),
    };
  }
}
