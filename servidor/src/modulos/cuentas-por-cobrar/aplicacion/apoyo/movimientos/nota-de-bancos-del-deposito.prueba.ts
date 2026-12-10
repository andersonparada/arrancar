import { describe, expect, it, vi } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { BancosNoDisponible } from '../../../dominio/cobros/errores-de-cobros.js';
import {
  DatosDeBancosContradictorios,
  DepositoSeConfirmaEnBancos,
  NotaDeBancosNoSirve,
} from '../../../dominio/errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-caja.js';
import type { NotaDeBancosParaLigar } from '../../../dominio/nota-de-bancos-para-caja.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';
import { notaDeBancosDelDeposito } from './nota-de-bancos-del-deposito.js';

const operador = operadorDePrueba();
const deposito = { id: { valor: 'dep-1' }, tipo: 'deposito', montoEnCentavos: 4000, referencia: 'B-1' };
const traslado = { ...deposito, tipo: 'traslado' };
const libre: NotaDeBancosParaLigar = {
  tipo: 'credito',
  montoEnCentavos: 4000,
  saldoInicial: false,
  sinEfecto: false,
  esInverso: false,
  tieneOrigen: false,
  yaLigada: false,
  enQuetzales: true,
};

function dependencias(opciones: { bancos?: boolean; nota?: NotaDeBancosParaLigar | null } = {}) {
  const registrar = vi.fn(async () => ({ movimientoId: 'nota-nueva' }));
  const ligar = vi.fn(async () => undefined);
  const deps = {
    funciones: { bancosActivo: async () => opciones.bancos ?? true },
    notasDeBancos: { buscar: async () => opciones.nota ?? null },
    ordenesAlBanco: { registrar, ligar },
    reloj: { hoy: async () => '2026-12-08' },
  } as unknown as DependenciasDeMovimientos;
  return { deps, registrar, ligar };
}

const resolver = (deps: DependenciasDeMovimientos, datos = {}, movimiento: unknown = deposito) =>
  notaDeBancosDelDeposito(deps, operador, { movimiento: movimiento as PropiedadesDeMovimiento, datos });

describe('la nota de Bancos de un depósito de caja', () => {
  it('con la cuenta registra la nota de crédito, con la fecha de hoy y la boleta del depósito por omisión', async () => {
    const { deps, registrar } = dependencias();

    const id = await resolver(deps, { cuentaBancariaId: 'cta' });

    expect(id).toBe('nota-nueva');
    expect(registrar).toHaveBeenCalledWith(operador, {
      movimientoDeCajaId: 'dep-1',
      cuentaBancariaId: 'cta',
      fecha: '2026-12-08',
      montoCentavos: 4000,
      referencia: 'B-1',
    });
  });

  it('con una nota existente la valida, la liga al depósito en Bancos y no registra otra', async () => {
    const { deps, registrar, ligar } = dependencias({ nota: libre });

    expect(await resolver(deps, { movimientoDeBancoId: 'n1' })).toBe('n1');
    expect(registrar).not.toHaveBeenCalled();
    expect(ligar).toHaveBeenCalledWith(operador, { movimientoDeCajaId: 'dep-1', movimientoDeBancoId: 'n1' });
  });

  it('rechaza una nota que no sirve', async () => {
    const { deps, ligar } = dependencias({ nota: { ...libre, montoEnCentavos: 1 } });

    await expect(resolver(deps, { movimientoDeBancoId: 'n1' })).rejects.toBeInstanceOf(NotaDeBancosNoSirve);
    expect(ligar).not.toHaveBeenCalled();
  });

  it('rechaza la cuenta y la nota juntas, y la falta de ambas', async () => {
    const { deps } = dependencias({ nota: libre });

    await expect(resolver(deps, { cuentaBancariaId: 'c', movimientoDeBancoId: 'n' })).rejects.toBeInstanceOf(
      DatosDeBancosContradictorios,
    );
    await expect(resolver(deps, {})).rejects.toBeInstanceOf(DepositoSeConfirmaEnBancos);
  });

  it('sin Bancos no hay nota, y pedirla es un error', async () => {
    const { deps } = dependencias({ bancos: false });

    expect(await resolver(deps, {})).toBeNull();
    await expect(resolver(deps, { cuentaBancariaId: 'c' })).rejects.toBeInstanceOf(BancosNoDisponible);
  });

  it('un traslado no pasa por Bancos', async () => {
    const { deps, registrar } = dependencias();

    expect(await resolver(deps, { cuentaBancariaId: 'c' }, traslado)).toBeNull();
    expect(registrar).not.toHaveBeenCalled();
  });
});
