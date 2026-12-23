import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import {
  CajaConEfectivoEnTransito,
  CajaConEfectivoSinRetirar,
  CajaConTurnoAbierto,
  CarteraConSaldos,
  ExistenciasConPendientes,
  RequiereVerTodasLasCajas,
} from '../../dominio/errores-de-funciones.js';
import type { CambiosDeFunciones } from '../../dominio/funciones-de-empresa.js';
import type { ConsultasParaApagar } from '../puertos/puertos-para-apagar.js';

const RECURSO_DE_CAJAS = 'cuentas-por-cobrar.cajas';

/** Lo que la revisión averiguó y el caso de uso necesita después. */
export interface ResultadoDeLaRevision {
  /** Se apaga el control de existencias y Inventarios tiene mercadería: hace falta el conteo valuado. */
  pideConteo: boolean;
  /** Lo que no impide apagar pero conviene saber. */
  avisos: string[];
}

/**
 * Las reglas de §24.3 para apagar cada función: la **caja** no se apaga con turnos abiertos, efectivo en tránsito o
 * efectivo sin retirar; el **crédito** siempre se puede; la **cartera** no se apaga con ningún saldo; el **control de
 * existencias** no con descargas pendientes. Encender no se revisa.
 */
export class RevisorAlApagar {
  constructor(private readonly consultas: ConsultasParaApagar) {}

  /** @throws ErrorEsperado con el código de la regla que impide apagar. */
  async revisar({ apaga }: CambiosDeFunciones, operador: Operador): Promise<ResultadoDeLaRevision> {
    if (apaga.includes('caja') || apaga.includes('controlDeExistencias')) exigirVerTodasLasCajas(operador);
    if (apaga.includes('caja')) await this.revisarCaja();
    if (apaga.includes('cartera')) await this.revisarCartera();
    const avisos = apaga.includes('caja') ? await this.avisosDeCaja() : [];
    if (!apaga.includes('controlDeExistencias')) return { pideConteo: false, avisos };
    await this.revisarDescargas();
    return { pideConteo: await this.consultas.hayExistencias(), avisos };
  }

  private async avisosDeCaja(): Promise<string[]> {
    const pedidos = await this.consultas.pedidosPorCobrarEnTurno();
    if (pedidos === 0) return [];
    const quedan =
      pedidos === 1
        ? 'Queda 1 pedido por cobrar de una caja con turno. Para cobrarlo'
        : `Quedan ${pedidos} pedidos por cobrar de cajas con turno. Para cobrarlos`;
    return [`${quedan} tendrá que encender la caja y abrir un turno.`];
  }

  private async revisarCaja(): Promise<void> {
    const turnos = await this.consultas.turnosAbiertos();
    if (turnos > 0) throw new CajaConTurnoAbierto(turnos);
    const enTransito = await this.consultas.movimientosEnTransito();
    if (enTransito > 0) throw new CajaConEfectivoEnTransito(enTransito);
    const cajas = await this.consultas.cajasConEfectivoSinRetirar();
    if (cajas > 0) throw new CajaConEfectivoSinRetirar(cajas);
  }

  private async revisarCartera(): Promise<void> {
    const saldos = await this.consultas.saldosDeLaCartera();
    if (saldos.porCobrarCentavos > 0 || saldos.aFavorCentavos > 0) throw new CarteraConSaldos(saldos);
  }

  private async revisarDescargas(): Promise<void> {
    const lineas = await this.consultas.descargasPendientes();
    if (lineas > 0) throw new ExistenciasConPendientes(lineas);
  }
}

/**
 * Las tablas de caja y de ventas se limitan por caja: quien no ve todas vería cero filas y la regla fallaría abierta.
 * Por eso, para apagar lo que depende de ellas, se exige ver todas las cajas.
 */
function exigirVerTodasLasCajas(operador: Operador): void {
  if (!operador.recursosAlcanceTotal?.includes(RECURSO_DE_CAJAS)) throw new RequiereVerTodasLasCajas();
}
