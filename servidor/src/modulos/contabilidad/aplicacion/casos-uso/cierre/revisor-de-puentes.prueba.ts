import { describe, expect, it } from 'vitest';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EnlacesFijos } from '../../../pruebas/dobles-de-cierre.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import { RevisorDePuentes } from './revisor-de-puentes.js';

const enero = { ejercicio: 2026, mes: 1 };
const INVENTARIO: RolDeCuenta = 'puente_compras_de_inventario';
const ACTIVOS: RolDeCuenta = 'puente_compras_de_activos';

interface Caso {
  enlaces: Partial<Record<RolDeCuenta, string>>;
  activos?: string[];
  informados?: Array<{ rol: RolDeCuenta; cuentaId: string }>;
  viejas?: Array<{ rol: RolDeCuenta; cuentaId: string }>;
}

async function revisar({ enlaces, activos = [], informados = [], viejas = [] }: Caso, saldo = -25_000) {
  const dependencias = {
    enlaces: new EnlacesFijos(enlaces),
    modulosActivos: { de: async () => new Set(activos) },
    consultas: { mayorAlCierre: async (_c: unknown, ids: string[]) => new Map(ids.map((id) => [id, saldo])) },
    cuentas: { buscarVarias: async () => [] },
  } as unknown as DependenciasDeCierre;
  const saldos = informados as never;
  const datos = { clave: enero, saldos, viejas };
  return (await new RevisorDePuentes(dependencias).revisar(operadorDePrueba(), datos)).hallazgos;
}

describe('revisor de los puentes que nadie informa', () => {
  it('lee el enlace aunque el módulo esté apagado y dice el saldo sin signo', async () => {
    const hallazgos = await revisar({ enlaces: { [INVENTARIO]: 'c1' } });

    expect(hallazgos).toHaveLength(1);
    expect(hallazgos[0]).toMatchObject({ codigo: 'puente_sin_modulo', nivel: 'pide_motivo' });
    expect(hallazgos[0]!.mensaje).toContain('La cuenta c1 tiene Q250.00');
  });

  it('no repite la cuenta que ya se comparó por otro rol ni la que comparten los dos puentes', async () => {
    const yaComparada = await revisar({
      enlaces: { [INVENTARIO]: 'c1' },
      informados: [{ rol: 'proveedores', cuentaId: 'c1' }],
    });
    const compartida = await revisar({ enlaces: { [INVENTARIO]: 'c1', [ACTIVOS]: 'c1' } });

    expect(yaComparada).toEqual([]);
    expect(compartida).toHaveLength(1);
  });

  it('sin enlace, con el rol informado, con saldo en cero o con Inventarios encendido no dice nada', async () => {
    expect(await revisar({ enlaces: {} })).toEqual([]);
    expect(
      await revisar({ enlaces: { [INVENTARIO]: 'c1' }, informados: [{ rol: INVENTARIO, cuentaId: 'c1' }] }),
    ).toEqual([]);
    expect(await revisar({ enlaces: { [INVENTARIO]: 'c1' } }, 0)).toEqual([]);
    expect(await revisar({ enlaces: { [INVENTARIO]: 'c1' }, activos: ['inventarios'] })).toEqual([]);
  });

  it('la cuenta vieja sin enlace sigue pidiendo motivo aunque se haya cambiado o quitado el enlace (H9)', async () => {
    const viejas = [{ rol: INVENTARIO, cuentaId: 'vieja' }];

    expect(await revisar({ enlaces: { [INVENTARIO]: 'c1' }, viejas })).toHaveLength(2);
    expect(await revisar({ enlaces: {}, viejas })).toHaveLength(1);
  });
});
