import { describe, expect, it } from 'vitest';
import type { EntradaDeAuditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { InicioContable } from '../../../dominio/inicio.js';
import { exigirMotivoParaArmar } from './exigir-motivo-para-armar.js';

const inicio = InicioContable.crear(Identificador.desde('11111111-1111-4111-8111-111111111111'), {
  fecha: '2027-02-01',
  caso: 'posterior',
  mascara: '9.9.99.99',
  plantilla: null,
  firmaRepresentante: null,
  firmaContador: null,
  registroDelContador: null,
});

function escenario(casos: { nombre: string; fecha: string }[]) {
  const registradas: EntradaDeAuditoria[] = [];
  const dependencias = {
    resueltas: { listar: async () => casos },
    auditoria: { registrar: async (entrada: EntradaDeAuditoria) => void registradas.push(entrada) },
  };
  return { dependencias, registradas };
}

describe('armar otra vez con anulaciones resueltas a mano', () => {
  it('sin casos no pide nada', async () => {
    const { dependencias, registradas } = escenario([]);

    await exigirMotivoParaArmar(dependencias, { inicio, motivo: null });

    expect(registradas).toEqual([]);
  });

  it('con casos pide el motivo y dice cuáles revisar', async () => {
    const { dependencias } = escenario([{ nombre: 'bancos.movimiento_anulado', fecha: '2027-03-05' }]);

    await expect(exigirMotivoParaArmar(dependencias, { inicio, motivo: ' ' })).rejects.toMatchObject({
      codigo: 'motivo_para_armar_requerido',
      message: expect.stringContaining('Anulación o corrección de Bancos del 05/03/2027'),
    });
  });

  it('el motivo queda en la auditoría del inicio', async () => {
    const { dependencias, registradas } = escenario([{ nombre: 'bancos.movimiento_anulado', fecha: '2027-03-05' }]);

    await exigirMotivoParaArmar(dependencias, { inicio, motivo: 'Revisado con el contador' });

    expect(registradas).toEqual([
      expect.objectContaining({ recurso: 'contabilidad.inicio', motivo: 'Revisado con el contador' }),
    ]);
  });
});
