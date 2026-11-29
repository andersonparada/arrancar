import { describe, expect, it, vi } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { ChequeAnulado, DecisionDeCheque } from '../../../dominio/decision-de-cheque-anulado.js';
import { PagoSustitutoLigadoADecision } from '../../../dominio/errores-de-cheques-anulados.js';
import { ChequeDeAperturaYaDecidido } from '../../errores-de-cheques-anulados.js';
import { AtenderCambioDelPagoSustituto } from './atender-cambio-del-pago-sustituto.js';
import type { DependenciasDeLaBandeja } from './dependencias-de-la-bandeja.js';
import { DescartarDeudaDeChequeAnulado } from './descartar-deuda-de-cheque-anulado.js';
import { DeshacerDecisionDeChequeAnulado } from './deshacer-decision-de-cheque-anulado.js';
import { ReconocerDeudaDeChequeAnulado } from './reconocer-deuda-de-cheque-anulado.js';

const operador = operadorDePrueba();
const movimientoId = crypto.randomUUID();
const proveedorId = crypto.randomUUID();

const cheque: ChequeAnulado = {
  movimientoId,
  inversoId: crypto.randomUUID(),
  cuentaBancariaId: crypto.randomUUID(),
  numeroDeCheque: 'Cheque 7',
  fecha: '2025-12-20',
  montoCentavos: 3_000_000,
  beneficiario: 'Proveedor',
  fechaDelInverso: '2026-03-10',
};

const decisionGuardada = (cambios: Partial<DecisionDeCheque> = {}): DecisionDeCheque => ({
  id: crypto.randomUUID(),
  movimientoId,
  inversoId: cheque.inversoId,
  decision: 'descartada',
  causaDeDescarte: 'no_se_debe',
  proveedorId: null,
  naturaleza: null,
  documentoId: null,
  fecha: cheque.fechaDelInverso,
  medioDePago: null,
  movimientoDePagoId: null,
  moduloDelPago: null,
  documentoDelPagoId: null,
  motivo: 'x',
  estado: 'vigente',
  deshechaEn: null,
  deshechaPor: null,
  motivoDeDeshacer: null,
  ...cambios,
});

/** Las dependencias con dobles que anotan lo que se llama; `vigente` es la decisión que ya tiene el cheque. */
function armar(vigente: DecisionDeCheque | null = null, proveedor: { tieneNit: boolean } | null = { tieneNit: false }) {
  const publicador = new PublicadorEventosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    publicadorEventos: publicador,
    auditoria,
    reloj: new RelojFijo('2026-11-29'),
    bancos: { bloquearCheque: vi.fn(async () => cheque) },
    decisiones: {
      vigenteDelCheque: vi.fn(async () => vigente),
      vigenteDelPagoSustituto: vi.fn(async () => vigente),
      agregar: vi.fn(async (id: string, nueva: object) => decisionGuardada({ id, ...nueva })),
      deshacer: vi.fn(async () => undefined),
    },
    proveedores: { datosDe: vi.fn(async () => proveedor) },
    cargos: { agregar: vi.fn(async () => crypto.randomUUID()) },
    cargaInicial: { obtener: vi.fn(async () => ({ fechaDeInicio: '2026-02-01', cerrada: false })) },
    pagoSustituto: {
      ligar: vi.fn(async () => ({
        fecha: '2026-04-02',
        montoCentavos: 2_500_000,
        avisos: [{ codigo: 'a', mensaje: 'Monto distinto' }],
      })),
      desligar: vi.fn(async () => undefined),
    },
    documentos: { buscarPorId: vi.fn(), anular: vi.fn() },
  } as unknown as DependenciasDeLaBandeja;
  return { dependencias, publicador, auditoria };
}

describe('ReconocerDeudaDeChequeAnulado', () => {
  const pedido = { movimientoId, proveedorId, naturaleza: 'socio' };

  it('crea el cargo por el monto del cheque, guarda la decisión con su naturaleza y avisa del NIT nulo', async () => {
    const { dependencias, publicador } = armar();

    const dto = await new ReconocerDeudaDeChequeAnulado(dependencias).ejecutar(operador, pedido);

    expect(dependencias.cargos.agregar).toHaveBeenCalledWith(
      expect.objectContaining({
        totalCentavos: 3_000_000,
        fecha: '2026-03-10',
        numero: 'Cheque 7 de apertura',
        tipo: 'factura',
      }),
    );
    expect(dto).toMatchObject({ decision: 'reconocida', naturaleza: 'socio' });
    expect(dto.avisos).toHaveLength(1);
    expect(publicador.nombres()).toEqual(['cuentas-por-pagar.cheque_de_apertura_anulado_decidido']);
  });

  it('un cheque ya decidido o un proveedor no disponible no crean el cargo', async () => {
    const decidido = armar(decisionGuardada());
    const sinProveedor = armar(null, null);

    await expect(new ReconocerDeudaDeChequeAnulado(decidido.dependencias).ejecutar(operador, pedido)).rejects.toThrow(
      ChequeDeAperturaYaDecidido,
    );
    await expect(
      new ReconocerDeudaDeChequeAnulado(sinProveedor.dependencias).ejecutar(operador, pedido),
    ).rejects.toThrow();

    expect(decidido.dependencias.cargos.agregar).not.toHaveBeenCalled();
    expect(sinProveedor.dependencias.cargos.agregar).not.toHaveBeenCalled();
  });
});

describe('DescartarDeudaDeChequeAnulado', () => {
  const ligada = { causa: 'ya_pagada', medio: 'cuenta_bancaria', movimientoDePagoId: crypto.randomUUID() };

  it('liga el pago sustituto en Bancos con el id de la decisión y toma su fecha', async () => {
    const { dependencias } = armar();

    const dto = await new DescartarDeudaDeChequeAnulado(dependencias).ejecutar(operador, {
      ...ligada,
      causa: 'ya_pagada',
      movimientoId,
      motivo: 'Se pagó con el cheque 9',
    });

    const [, decision] = vi.mocked(dependencias.decisiones.agregar).mock.calls[0]!;
    expect(dependencias.pagoSustituto.ligar).toHaveBeenCalledWith(
      operador,
      expect.objectContaining({ movimientoId: ligada.movimientoDePagoId, montoEsperadoCentavos: 3_000_000 }),
    );
    expect(decision).toMatchObject({ decision: 'descartada', fecha: '2026-04-02', medioDePago: 'cuenta_bancaria' });
    expect(dto.avisos).toEqual(['Monto distinto']);
  });

  it('no_se_debe no llama a Bancos y un motivo vacío no toca nada', async () => {
    const { dependencias } = armar();
    const descartar = new DescartarDeudaDeChequeAnulado(dependencias);

    await descartar.ejecutar(operador, { movimientoId, causa: 'no_se_debe', motivo: 'Se devolvió' });
    await expect(descartar.ejecutar(operador, { movimientoId, causa: 'no_se_debe', motivo: ' ' })).rejects.toThrow();

    expect(dependencias.pagoSustituto.ligar).not.toHaveBeenCalled();
    expect(dependencias.decisiones.agregar).toHaveBeenCalledTimes(1);
  });
});

describe('DeshacerDecisionDeChequeAnulado', () => {
  it('desliga el pago sustituto, deshace la decisión y la audita', async () => {
    const pago = crypto.randomUUID();
    const decision = decisionGuardada({
      causaDeDescarte: 'ya_pagada',
      medioDePago: 'cuenta_bancaria',
      movimientoDePagoId: pago,
    });
    const { dependencias, auditoria, publicador } = armar(decision);

    await new DeshacerDecisionDeChequeAnulado(dependencias).ejecutar(operador, { movimientoId, motivo: 'Otro pago' });

    expect(dependencias.pagoSustituto.desligar).toHaveBeenCalledWith(
      operador,
      expect.objectContaining({ movimientoId: pago, motivo: 'Otro pago' }),
    );
    expect(dependencias.decisiones.deshacer).toHaveBeenCalledWith(decision.id, {
      por: operador.usuarioId,
      motivo: 'Otro pago',
    });
    expect(auditoria.acciones()).toEqual(['cuentas-por-pagar.cheques-de-apertura-anulados:anular']);
    expect(publicador.nombres()).toEqual(['cuentas-por-pagar.cheque_de_apertura_anulado_deshecho']);
  });

  it('un cheque sin decisión vigente no se deshace', async () => {
    const { dependencias } = armar(null);

    await expect(
      new DeshacerDecisionDeChequeAnulado(dependencias).ejecutar(operador, { movimientoId, motivo: 'x' }),
    ).rejects.toThrow();
    expect(dependencias.decisiones.deshacer).not.toHaveBeenCalled();
  });
});

describe('AtenderCambioDelPagoSustituto', () => {
  const aviso = { movimientoId, cambio: 'anular' as const, formaDeAnulacion: null, motivo: null, fecha: null };

  it('rechaza el cambio del movimiento que es pago sustituto de una decisión vigente', async () => {
    const { dependencias } = armar(decisionGuardada());

    await expect(new AtenderCambioDelPagoSustituto(dependencias).ejecutar(operador, aviso)).rejects.toThrow(
      PagoSustitutoLigadoADecision,
    );
  });

  it('deja pasar cualquier otro movimiento', async () => {
    const { dependencias } = armar(null);

    await expect(new AtenderCambioDelPagoSustituto(dependencias).ejecutar(operador, aviso)).resolves.toBeUndefined();
  });
});
