import type { RolDeCuenta, SaldosDeAuxiliares } from '../../../../core/contratos/contabilidad.contratos.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';

type Aviso = NonNullable<SaldosDeAuxiliares['saldosPorRevertir']>;

/** Los roles que algún módulo dejó de registrar y que conviene mirar en el mayor. */
export const rolesPorRevertir = (respuestas: ReadonlyArray<{ saldos: SaldosDeAuxiliares }>): RolDeCuenta[] => [
  ...new Set(respuestas.flatMap(({ saldos }) => saldos.saldosPorRevertir?.roles ?? [])),
];

/**
 * Lo que un módulo dejó de registrar pero el mayor todavía conserva: se avisa solo mientras la cuenta del rol tenga saldo,
 * así el aviso se va cuando el contador revierte (leído del mayor y no del auxiliar del módulo).
 */
export function hallazgosDeSaldosPorRevertir(
  respuestas: ReadonlyArray<{ saldos: SaldosDeAuxiliares }>,
  mayorDelRol: ReadonlyMap<RolDeCuenta, number>,
): HallazgoDeCierre[] {
  return respuestas.flatMap(({ saldos }) => {
    const aviso: Aviso | undefined = saldos.saldosPorRevertir;
    const conSaldo = aviso?.roles.some((rol) => (mayorDelRol.get(rol) ?? 0) !== 0) ?? false;
    if (aviso === undefined || !conSaldo) return [];
    return [
      {
        codigo: 'saldos_por_revertir',
        nivel: 'aviso' as const,
        mensaje: `${saldos.nombreDelModulo}: ${aviso.mensaje}`,
      },
    ];
  });
}
