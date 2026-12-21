import type { SaldosDeAuxiliares } from '../../../../core/contratos/contabilidad.contratos.js';
import type { SaldosDeCultivos } from '../../puertos/carga-inicial.js';

/**
 * Responde la pregunta `contabilidad.saldos_de_auxiliares` con lo que el auxiliar de costos lleva a la fecha: el cultivo en
 * proceso y las plantaciones en formación por cultivo, y la bolsa común por localidad. Los jornales por pagar, las cargas y
 * la renta en especie por pagar no son de auxiliar: los cancela otro módulo y la apertura los toma de la partida manual.
 * Sirve igual para la apertura (el día anterior al inicio) y para las cuadraturas; corre en la transacción de quien pregunta.
 */
export class ResponderSaldosDeAuxiliaresDeCultivos {
  constructor(private readonly saldos: SaldosDeCultivos) {}

  async ejecutar({ fecha }: { fecha: string }): Promise<SaldosDeAuxiliares> {
    const saldos = await this.saldos.hasta(fecha);
    return {
      nombreDelModulo: 'Cultivos',
      lineas: saldos
        .filter(({ montoCentavos }) => montoCentavos !== 0)
        .map(({ rol, llave, etiqueta, montoCentavos }) => ({ rol, llave, terceroId: null, montoCentavos, etiqueta })),
      pendientes: [],
    };
  }
}
