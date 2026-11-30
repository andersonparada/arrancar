import type { SaldosDeAuxiliares } from '../../../../core/contratos/contabilidad.contratos.js';
import type { ConsultasDeSaldosEnLibros } from '../../puertos/consultas-de-saldos-en-libros.js';

/**
 * Responde la pregunta `contabilidad.saldos_de_auxiliares` con el saldo en libros de cada cuenta bancaria a la fecha
 * (rol `cuenta_bancaria`, llave = la cuenta, positivo = a favor de la empresa). Sirve igual para la apertura (el día
 * anterior al inicio contable) y para las cuadraturas. Corre en la transacción de quien pregunta.
 */
export class ResponderSaldosDeAuxiliaresDeBancos {
  constructor(private readonly consultas: ConsultasDeSaldosEnLibros) {}

  async ejecutar({ fecha }: { fecha: string }): Promise<SaldosDeAuxiliares> {
    const cuentas = await this.consultas.hasta(fecha);
    return {
      nombreDelModulo: 'Bancos',
      lineas: cuentas
        .filter(({ saldoCentavos }) => saldoCentavos !== 0)
        .map(({ cuentaBancariaId, nombre, saldoCentavos }) => ({
          rol: 'cuenta_bancaria',
          llave: cuentaBancariaId,
          terceroId: null,
          montoCentavos: saldoCentavos,
          etiqueta: nombre,
        })),
      pendientes: [],
    };
  }
}
