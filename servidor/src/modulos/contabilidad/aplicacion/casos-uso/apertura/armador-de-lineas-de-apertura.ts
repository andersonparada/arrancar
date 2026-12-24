import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { AperturaSinEnlace } from '../../../dominio/errores.js';
import type { LineaDeApertura } from '../../../dominio/apertura.js';
import type { LineaSinNumerar } from '../../../dominio/partida-automatica.js';
import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';

/** La llave de una línea de cuenta bancaria es la cuenta bancaria misma: va como auxiliar de la línea. */
const cuentaBancariaDe = (linea: LineaDeApertura): string | null =>
  linea.rol === 'cuenta_bancaria' ? linea.llave : null;

/** Busca la cuenta contable de cada línea de una apertura por sus enlaces (el de su llave o, si no hay, el general). */
export class ArmadorDeLineasDeApertura {
  private readonly cuentas = new Map<string, string | null>();

  constructor(private readonly enlaces: ResolutorDeEnlaces) {}

  /** @throws AperturaSinEnlace si algún rol (con su llave) no tiene cuenta. */
  async armar(lineas: readonly LineaDeApertura[]): Promise<LineaSinNumerar[]> {
    const armadas: LineaSinNumerar[] = [];
    for (const linea of lineas) {
      const cuentaId = await this.buscar(linea.rol, linea.llave);
      if (!cuentaId) throw new AperturaSinEnlace(linea.rol, linea.llave);
      armadas.push({
        cuentaId,
        debe: linea.debe,
        haber: linea.haber,
        descripcion: linea.descripcion,
        terceroId: linea.terceroId,
        localidadId: null,
        departamentoId: null,
        cuentaBancariaId: cuentaBancariaDe(linea),
        activoId: null,
        documentoId: null,
        rol: linea.rol,
        llave: linea.llave,
      });
    }
    return armadas;
  }

  /** Los roles (con su llave) de esas líneas que aún no tienen cuenta, sin repetir; para avisarlo antes de cerrar. */
  async sinEnlace(lineas: readonly LineaDeApertura[]): Promise<string[]> {
    const faltantes = new Set<string>();
    for (const { rol, llave } of lineas) {
      if (!(await this.buscar(rol, llave))) faltantes.add(rol);
    }
    return [...faltantes];
  }

  /** La cuenta de la puente, o `null` si aún no está enlazada. */
  puente(): Promise<string | null> {
    return this.buscar('puente_de_apertura', null);
  }

  private async buscar(rol: RolDeCuenta, llave: string | null): Promise<string | null> {
    const clave = `${rol}|${llave ?? ''}`;
    if (!this.cuentas.has(clave)) this.cuentas.set(clave, await this.enlaces.cuentaDe(rol, llave));
    return this.cuentas.get(clave) ?? null;
  }
}
