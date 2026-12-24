import { FaltaEnlace, PartidaSinRol } from '../../../dominio/hechos/errores-de-hechos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { LineaDePartida } from '../../../dominio/linea-de-partida.js';
import type { LineaSinNumerar } from '../../../dominio/partida-automatica.js';
import type { CuentasParaPartidas } from '../../puertos/puertos-de-partidas.js';
import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';

/** Qué cambia en las líneas de una reversa cuando lo que se deshace ya no se puede cancelar (V-5). */
export interface AjustesDeLaReversa {
  /** El crédito fiscal ya se usó en una declaración presentada: la reversa no lo acredita. */
  ivaDeUnaDeclaracion: boolean;
  /** La partida es de un ejercicio cerrado: lo que era resultado va a ajustes de ejercicios anteriores. */
  ejercicioCerrado: boolean;
  /** El cheque sigue en el banco (desligado): lo que era del banco va a la transitoria de apertura. */
  bancoALaTransitoria?: boolean;
  /** El cheque ligado tarde se anuló: lo que fue a la transitoria es el banco de esta cuenta, que recupera el dinero. */
  transitoriaAlBanco?: string;
}

const BANCO = 'cuenta_bancaria';
const TRANSITORIA = 'apertura_por_regularizar';

const sinAjustes = (ajustes: AjustesDeLaReversa) => !ajustes.ivaDeUnaDeclaracion && !ajustes.ejercicioCerrado;

const CHEQUE_ANULADO =
  'Cheque de apertura anulado. El dinero vuelve al banco; lo que quedó en la transitoria lo salda el contador';

export const PAGO_DESLIGADO =
  'Pago desligado de un cheque de apertura que sigue en el banco. Se salda al clasificar el cheque';

/** Las líneas inversas de una partida, con los destinos de V-5 cuando corresponden. */
export class AjustadorDeReversa {
  constructor(
    private readonly enlaces: ResolutorDeEnlaces,
    private readonly cuentas: Pick<CuentasParaPartidas, 'buscarVarias'>,
  ) {}

  /** @throws PartidaSinRol si hay que cambiar una línea por lo que es (IVA, transitoria) y la partida no lo dice. */
  async invertir(original: readonly LineaDePartida[], ajustes: AjustesDeLaReversa): Promise<LineaSinNumerar[]> {
    const alReves = original.map(({ numero: _numero, ...linea }) => ({
      ...linea,
      debe: linea.haber,
      haber: linea.debe,
    }));
    const inversas = await this.conElBanco(alReves, ajustes);
    if (sinAjustes(ajustes)) return inversas;
    const sinIva = ajustes.ivaDeUnaDeclaracion ? await this.aRectificar(inversas) : inversas;
    return ajustes.ejercicioCerrado ? this.aAjustes(sinIva) : sinIva;
  }

  /** El crédito fiscal ya declarado se reconoce por lo que dice su línea, no por el enlace de hoy (CT-ORI-m, H2). */
  private async aRectificar(lineas: LineaSinNumerar[]): Promise<LineaSinNumerar[]> {
    if (lineas.some(({ rol }) => !rol)) throw new PartidaSinRol();
    if (lineas.every(({ rol }) => rol !== 'iva_credito_fiscal')) return lineas;
    const cuentaId = await this.cuentaDe('iva_por_rectificar');
    return lineas.map((linea) =>
      linea.rol === 'iva_credito_fiscal' ? { ...linea, cuentaId, rol: 'iva_por_rectificar', llave: null } : linea,
    );
  }

  private async aAjustes(lineas: LineaSinNumerar[]): Promise<LineaSinNumerar[]> {
    const aparte = (linea: LineaSinNumerar) => linea.rol !== 'iva_por_rectificar';
    const resultados = await this.cuentasDeResultados(lineas.filter(aparte));
    if (resultados.size === 0) return lineas;
    const rol = 'ajustes_de_ejercicios_anteriores';
    const cuentaId = await this.cuentaDe(rol);
    return lineas.map((linea) =>
      aparte(linea) && resultados.has(linea.cuentaId) ? { ...linea, cuentaId, rol, llave: null } : linea,
    );
  }

  private conElBanco(lineas: LineaSinNumerar[], ajustes: AjustesDeLaReversa): Promise<LineaSinNumerar[]> {
    if (ajustes.bancoALaTransitoria) return this.sinElBanco(lineas);
    return ajustes.transitoriaAlBanco ? this.delBanco(lineas, ajustes.transitoriaAlBanco) : Promise.resolve(lineas);
  }

  /** La línea de la transitoria se reconoce por su rol: el enlace pudo cambiar desde que se ligó el cheque. */
  private async delBanco(lineas: LineaSinNumerar[], cuentaBancariaId: string): Promise<LineaSinNumerar[]> {
    if (lineas.some(({ rol }) => !rol)) throw new PartidaSinRol('la de la transitoria de apertura');
    const cuentaId = await this.cuentaDe('cuenta_bancaria', cuentaBancariaId);
    return lineas.map((linea) =>
      linea.rol === TRANSITORIA
        ? {
            ...linea,
            ...{ cuentaId, cuentaBancariaId, descripcion: CHEQUE_ANULADO },
            rol: BANCO,
            llave: cuentaBancariaId,
          }
        : linea,
    );
  }

  private async sinElBanco(lineas: LineaSinNumerar[]): Promise<LineaSinNumerar[]> {
    if (lineas.every(({ cuentaBancariaId }) => !cuentaBancariaId)) return lineas;
    const cuentaId = await this.cuentaDe(TRANSITORIA);
    return lineas.map((linea) =>
      linea.cuentaBancariaId
        ? {
            ...linea,
            ...{ cuentaId, cuentaBancariaId: null, descripcion: PAGO_DESLIGADO },
            rol: TRANSITORIA,
            llave: null,
          }
        : linea,
    );
  }

  private async cuentaDe(rol: RolDeCuenta, llave: string | null = null): Promise<string> {
    const cuenta = await this.enlaces.cuentaDe(rol, llave);
    if (!cuenta) throw new FaltaEnlace(rol, llave);
    return cuenta;
  }

  private async cuentasDeResultados(lineas: readonly LineaSinNumerar[]): Promise<Set<string>> {
    const ids = [...new Set(lineas.map(({ cuentaId }) => cuentaId))];
    const cuentas = await this.cuentas.buscarVarias(ids);
    return new Set(cuentas.filter((cuenta) => cuenta.tipo === 'resultados').map((cuenta) => cuenta.id.valor));
  }
}
