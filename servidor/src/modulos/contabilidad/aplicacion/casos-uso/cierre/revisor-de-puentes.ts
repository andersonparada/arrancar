import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { hallazgoDePuenteSinModulo, PUENTES } from './puente-sin-modulo.js';

/** Los puentes de compras con saldo que ningún módulo informó: se lee el enlace aunque el módulo esté apagado. */
export class RevisorDePuentes {
  constructor(private readonly dependencias: DependenciasDeCierre) {}

  async revisar(
    operador: Operador,
    datos: { clave: ClaveDePeriodo; saldos: readonly SaldoDeAuxiliarEnlazado[] },
  ): Promise<HallazgoDeCierre[]> {
    const { modulosActivos } = this.dependencias;
    const informados = new Set(datos.saldos.map(({ rol }) => rol));
    const comparadas = new Set(datos.saldos.map(({ cuentaId }) => cuentaId));
    const activos = await modulosActivos.de(operador);
    const hallazgos: HallazgoDeCierre[] = [];
    for (const puente of PUENTES.filter(({ rol }) => !informados.has(rol))) {
      const cuentaId = await this.dependencias.enlaces.cuentaDe(puente.rol, null);
      if (cuentaId === null || comparadas.has(cuentaId)) continue;
      comparadas.add(cuentaId);
      const saldo = await this.saldoDe(datos.clave, cuentaId);
      hallazgos.push(...hallazgoDePuenteSinModulo({ puente, encendido: activos.has(puente.modulo), ...saldo }));
    }
    return hallazgos;
  }

  private async saldoDe(clave: ClaveDePeriodo, cuentaId: string) {
    const { consultas, cuentas } = this.dependencias;
    const mayor = await consultas.mayorAlCierre(clave, [cuentaId]);
    const [cuenta] = await cuentas.buscarVarias([cuentaId]);
    const etiqueta = cuenta ? `${cuenta.codigo} ${cuenta.instantanea().nombre}` : cuentaId;
    return { cuenta: etiqueta, saldoCentavos: Math.abs(mayor.get(cuentaId) ?? 0) };
  }
}
