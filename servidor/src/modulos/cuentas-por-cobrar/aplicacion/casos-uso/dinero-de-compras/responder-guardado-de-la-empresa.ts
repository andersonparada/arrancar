import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GuardadoDeLaEmpresa } from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import type { DependenciasDeCompras } from '../../apoyo/compras/dependencias-de-entradas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Si **esta empresa** (no la cuenta) lleva dinero guardado a esa fecha y si tiene cajas con turno. */
export class ResponderGuardadoDeLaEmpresa extends CasoDeUsoConFuncion<{ fecha: string }, GuardadoDeLaEmpresa> {
  readonly requisito = exento('Solo lee; dice qué usa la empresa');

  constructor(private readonly dependencias: DependenciasDeCompras) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, { fecha }: { fecha: string }): Promise<GuardadoDeLaEmpresa> {
    const funciones = await this.dependencias.funciones.leer();
    return {
      llevaDineroGuardado: await this.dependencias.dinero.seLlevaAl(fecha),
      conCajasDeTurno: funciones?.caja === true,
      antesDelPrimerConteo: await this.dependencias.dinero.antesDelPrimerConteo(fecha),
    };
  }
}
