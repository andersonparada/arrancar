import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { TarjetaSinCheques } from '../../../dominio/errores-de-tarjeta.js';
import { CrearChequera } from '../chequeras/crear-chequera.js';
import { CUENTA, armarEntorno, emisionDe, operador } from './soporte-de-pruebas-de-cheques.js';

let casos: Awaited<ReturnType<typeof armarEntorno>>;

beforeEach(async () => {
  casos = await armarEntorno();
});

describe('una tarjeta de crédito no tiene cheques', () => {
  it('no se emite un cheque en una cuenta que ahora es tarjeta', async () => {
    casos.movimientos.tarjetas.set(CUENTA, null);

    await expect(casos.emitir.ejecutar(operador, emisionDe(casos.chequeId))).rejects.toThrow(TarjetaSinCheques);
  });

  it('no se crea una chequera en una tarjeta', async () => {
    casos.movimientos.tarjetas.set(CUENTA, null);
    const crear = new CrearChequera({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      repositorio: casos.chequeras,
      repositorioCheques: casos.cheques,
      consultas: casos.chequeras,
      consultasMovimientos: casos.movimientos,
      limiteDeChequera: { maximoDeCheques: async () => 5000 },
      auditoria: casos.auditoria,
    });

    const nueva = crear.ejecutar(operador, { cuentaBancariaId: CUENTA, serie: 'Z', desde: 1, hasta: 10 });

    await expect(nueva).rejects.toThrow(TarjetaSinCheques);
  });
});
