import { FaltaEnlace } from '../../../dominio/hechos/errores-de-hechos.js';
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

  async invertir(original: readonly LineaDePartida[], ajustes: AjustesDeLaReversa): Promise<LineaSinNumerar[]> {
    const alReves = original.map(({ numero: _numero, ...linea }) => ({
      ...linea,
      debe: linea.haber,
      haber: linea.debe,
    }));
    const inversas = await this.conElBanco(alReves, ajustes);
    if (sinAjustes(ajustes)) return inversas;
    const iva = ajustes.ivaDeUnaDeclaracion ? await this.cuentaDe('iva_credito_fiscal') : null;
    const resultados = ajustes.ejercicioCerrado ? await this.cuentasDeResultados(original) : new Set<string>();
    const rectificar = iva ? await this.cuentaDe('iva_por_rectificar') : null;
    const anteriores = resultados.size > 0 ? await this.cuentaDe('ajustes_de_ejercicios_anteriores') : null;
    return inversas.map((linea) => {
      if (rectificar && linea.cuentaId === iva) return { ...linea, cuentaId: rectificar };
      if (anteriores && resultados.has(linea.cuentaId)) return { ...linea, cuentaId: anteriores };
      return linea;
    });
  }

  private conElBanco(lineas: LineaSinNumerar[], ajustes: AjustesDeLaReversa): Promise<LineaSinNumerar[]> {
    if (ajustes.bancoALaTransitoria) return this.sinElBanco(lineas);
    return ajustes.transitoriaAlBanco ? this.delBanco(lineas, ajustes.transitoriaAlBanco) : Promise.resolve(lineas);
  }

  private async delBanco(lineas: LineaSinNumerar[], cuentaBancariaId: string): Promise<LineaSinNumerar[]> {
    const transitoria = await this.cuentaDe('apertura_por_regularizar');
    const cuentaId = await this.cuentaDe('cuenta_bancaria', cuentaBancariaId);
    return lineas.map((linea) =>
      linea.cuentaId === transitoria ? { ...linea, cuentaId, cuentaBancariaId, descripcion: CHEQUE_ANULADO } : linea,
    );
  }

  private async sinElBanco(lineas: LineaSinNumerar[]): Promise<LineaSinNumerar[]> {
    if (lineas.every(({ cuentaBancariaId }) => !cuentaBancariaId)) return lineas;
    const cuentaId = await this.cuentaDe('apertura_por_regularizar');
    return lineas.map((linea) =>
      linea.cuentaBancariaId ? { ...linea, cuentaId, cuentaBancariaId: null, descripcion: PAGO_DESLIGADO } : linea,
    );
  }

  private async cuentaDe(rol: RolDeCuenta, llave: string | null = null): Promise<string> {
    const cuenta = await this.enlaces.cuentaDe(rol, llave);
    if (!cuenta) throw new FaltaEnlace(rol, llave);
    return cuenta;
  }

  private async cuentasDeResultados(lineas: readonly LineaDePartida[]): Promise<Set<string>> {
    const ids = [...new Set(lineas.map(({ cuentaId }) => cuentaId))];
    const cuentas = await this.cuentas.buscarVarias(ids);
    return new Set(cuentas.filter((cuenta) => cuenta.tipo === 'resultados').map((cuenta) => cuenta.id.valor));
  }
}
