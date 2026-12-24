import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { CuentaSinEnlace } from '../../puertos/puertos-de-cierre.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { hallazgoDePuenteSinModulo, PUENTES } from './puente-sin-modulo.js';

interface DatosDePuentes {
  clave: ClaveDePeriodo;
  saldos: readonly SaldoDeAuxiliarEnlazado[];
  viejas: readonly CuentaSinEnlace[];
}

export interface HallazgosDePuentes {
  hallazgos: HallazgoDeCierre[];
  cuentas: ReadonlySet<string>;
}

/** Los puentes de compras con saldo que ningún módulo informó: se lee el enlace aunque el módulo esté apagado. */
export class RevisorDePuentes {
  constructor(private readonly dependencias: DependenciasDeCierre) {}

  /** @returns lo que pide motivo y las cuentas de las que ya habló. */
  async revisar(operador: Operador, datos: DatosDePuentes): Promise<HallazgosDePuentes> {
    const { modulosActivos } = this.dependencias;
    const informados = new Set(datos.saldos.map(({ rol }) => rol));
    const comparadas = new Set(datos.saldos.map(({ cuentaId }) => cuentaId));
    const activos = await modulosActivos.de(operador);
    const hallazgos: HallazgoDeCierre[] = [];
    const cuentas = new Set<string>();
    for (const puente of PUENTES.filter(({ rol }) => !informados.has(rol))) {
      for (const cuentaId of await this.cuentasDe(puente.rol, datos.viejas)) {
        if (comparadas.has(cuentaId)) continue;
        comparadas.add(cuentaId);
        const saldo = await this.saldoDe(datos.clave, cuentaId);
        const nuevos = hallazgoDePuenteSinModulo({ puente, encendido: activos.has(puente.modulo), ...saldo });
        if (nuevos.length > 0) cuentas.add(cuentaId);
        hallazgos.push(...nuevos);
      }
    }
    return { hallazgos, cuentas };
  }

  /** La enlazada hoy y las viejas, sin enlace, donde quedó algo de ese puente. */
  private async cuentasDe(rol: RolDeCuenta, viejas: readonly CuentaSinEnlace[]): Promise<string[]> {
    const actual = await this.dependencias.enlaces.cuentaDe(rol, null);
    const deAntes = viejas.filter((vieja) => vieja.rol === rol).map(({ cuentaId }) => cuentaId);
    return actual === null ? deAntes : [actual, ...deAntes];
  }

  private async saldoDe(clave: ClaveDePeriodo, cuentaId: string) {
    const { consultas, cuentas } = this.dependencias;
    const mayor = await consultas.mayorAlCierre(clave, [cuentaId]);
    const [cuenta] = await cuentas.buscarVarias([cuentaId]);
    const etiqueta = cuenta ? `${cuenta.codigo} ${cuenta.instantanea().nombre}` : cuentaId;
    return { cuenta: etiqueta, saldoCentavos: Math.abs(mayor.get(cuentaId) ?? 0) };
  }
}
