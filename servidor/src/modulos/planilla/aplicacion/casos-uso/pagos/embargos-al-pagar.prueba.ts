import { describe, expect, it } from 'vitest';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';
import { RegistradorDePagos } from './registrador-de-pagos.js';

const recibo = (reciboId: string, nombreDelTrabajador: string): ReciboPorPagar => ({
  reciboId,
  planillaId: 'planilla',
  estadoDeLaPlanilla: 'aprobada',
  trabajadorId: reciboId,
  nombreDelTrabajador,
  vigente: true,
  estadoDePago: 'pendiente',
  netoCentavos: 100_00,
});

const RECIBOS = [recibo('1', 'Ana López'), recibo('2', 'Juan Pérez')];

const registrador = (sinConsiderar: string[]) =>
  new RegistradorDePagos({
    consultas: { planillasDe: async () => [], recibosPorPagar: async () => RECIBOS },
    embargosDelFiniquito: { recibosSinConsiderar: async () => sinConsiderar },
  } as unknown as DependenciasDePagos);

describe('el control de embargos al pagar', () => {
  it('deja pagar cuando no falta considerar ninguno', async () => {
    await expect(registrador([]).recibosPagables(['1', '2'])).resolves.toEqual(RECIBOS);
  });

  it('detiene todo el pago y nombra a quien tiene la orden', async () => {
    const pagar = registrador(['2']).recibosPagables(['1', '2']);

    await expect(pagar).rejects.toMatchObject({
      codigo: 'finiquito_con_embargo_sin_considerar',
      message: expect.stringContaining('de Juan Pérez que'),
    });
    await expect(pagar).rejects.toThrow('tampoco a las demás personas');
  });
});
