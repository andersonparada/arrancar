import type {
  ConsultasDelEfectivoDirecto,
  LineaDeDevolucionDelReporte,
  SaldosDelEfectivoDirecto,
} from '../aplicacion/puertos/puertos-del-efectivo-directo.js';
import type { CobrosEnMemoria } from './dobles-de-cobros.js';

/** El efectivo directo calculado sobre los cobros en memoria; las devoluciones se siembran a mano. */
export class EfectivoDirectoEnMemoria implements ConsultasDelEfectivoDirecto {
  depositosPorRevisar = async () => [];

  devoluciones: LineaDeDevolucionDelReporte[] = [];

  constructor(private readonly cobros: CobrosEnMemoria) {}

  async saldosAl(fecha: string): Promise<SaldosDelEfectivoDirecto> {
    const porDepositarCentavos = (await this.cobros.listar()).filas
      .map(({ cobro }) => cobro)
      .filter((cobro) => cobro.forma === 'directo' && cobro.estado === 'vigente' && cobro.fecha <= fecha)
      .filter((cobro) => ['efectivo', 'cheque'].includes(cobro.medio ?? ''))
      .reduce((suma, cobro) => suma + cobro.montoCentavos, 0);
    return { porDepositarCentavos, devueltoEnEfectivoCentavos: 0, sinReciboCentavos: 0 };
  }

  async devolucionesDelRango(): Promise<LineaDeDevolucionDelReporte[]> {
    return this.devoluciones;
  }

  async movimientosDelRango() {
    return {
      depositadoCentavos: 0,
      depositosAnterioresAnuladosCentavos: 0,
      devueltoCentavos: 0,
      devolucionesAnterioresAnuladasCentavos: 0,
    };
  }

  async contadoSinCaja() {
    return [];
  }

  async devueltoDelContado() {
    return [];
  }

  async diferenciasAlDepositar() {
    return { faltantes: { cantidad: 0, centavos: 0 }, sobrantes: { cantidad: 0, centavos: 0 } };
  }

  async veLaCajaDirecta() {
    return true;
  }
}
