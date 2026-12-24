import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { PagarReintegro, type DependenciasDePagoDeReintegro } from './pagar-reintegro.js';

const operador = { empresaId: 'e', usuarioId: 'otra' } as Operador;
const vista: VistaDeDescuentos = { verMontos: true, verEmbargos: true, pagarAnticipos: true, condonarAnticipos: true };
const ID = '0197c0a0-0000-7000-8000-000000000001';

const reintegro = {
  id: 'r',
  descuentoId: ID,
  tipo: 'reintegro',
  estado: 'por_pagar',
  forma: 'por_banco',
  fecha: '2026-07-14',
  montoCentavos: 6_000,
  motivo: 'Se descontó de más',
  registradoPor: 'quien',
};
const descuento = { id: ID, clase: 'prestamo', estado: 'vigente', saldo: '100.00', condonado: false };

describe('PagarReintegro', () => {
  it('le pasa a Bancos la fecha del pago, no la del registro', async () => {
    const preguntas: { fecha: string }[] = [];
    const deps = {
      unidadDeTrabajo: { ejecutar: (_: unknown, trabajo: () => Promise<unknown>) => trabajo() },
      devoluciones: { bloquear: async () => {} },
      descuentos: { bloquear: async () => ({}), buscar: async () => ({}), guardar: async () => {} },
      consultas: {
        obtener: async () => ({ ...descuento, montoTotal: '500.00', descontado: '400.00', reintegrado: '0.00' }),
        nombreDelTrabajador: async () => 'Ana',
        terceroDelTrabajador: async () => 't',
        beneficiarioAcreditado: async () => null,
      },
      abonos: { bloquear: async () => reintegro, pagar: async () => {} },
      reloj: { hoy: async () => '2026-07-15' },
      periodos: { estadoDe: async () => ({ abierta: true }) },
      separacion: { separacionDeFunciones: async () => 'avisar' },
      bancos: {
        estaActivo: async () => true,
        evaluarAprobacion: async (_: Operador, pago: { fecha: string }) => (
          preguntas.push(pago),
          { aplica: false, aprobadores: 0 }
        ),
        registrarNota: async () => ({ movimientoId: 'm', avisos: [] }),
        cuentaDelMovimiento: async () => 'c',
      },
      auditoria: { registrar: async () => {} },
      eventos: { publicar: async () => {} },
    } as unknown as DependenciasDePagoDeReintegro;

    await new PagarReintegro(deps).ejecutar(operador, {
      descuentoId: ID,
      reintegroId: 'r',
      pago: { forma: 'transferencia', cuentaBancariaId: 'c' },
      vista,
    });

    expect(preguntas.map(({ fecha }) => fecha)).toEqual(['2026-07-15']);
  });
});
