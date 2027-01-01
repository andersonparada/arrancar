import { describe, expect, it } from 'vitest';
import { AuditoriaEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DocumentoDeVentaParaDestino } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { DocumentosEnMemoria } from '../../../pruebas/dobles-de-cartera.js';
import type { TrasladosDeDeuda } from '../../puertos/puertos-de-documentos.js';
import { TrasladoDeLaDeuda } from './traslado-de-la-deuda.js';

const cliente = crypto.randomUUID();
const AJUSTE = {
  id: 'ajuste',
  documentoId: 'cargo',
  monto: '0.50',
  fecha: '2026-04-01',
  causa: 'diferencia_menor',
  motivo: 'Centavos',
  cobroId: null,
  estado: 'vigente',
};

function armar(conCastigo = false, finDeTramo: string | null = null) {
  const documentos = new DocumentosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const traslados: unknown[] = [];
  const puerto: TrasladosDeDeuda = {
    tienenCastigos: async () => conCastigo,
    ajustesVigentes: async () => [AJUSTE],
    trasladar: async (traslado) => void traslados.push(traslado),
    sustituyeCargos: async () => false,
    bloquearCobros: async () => {},
    sustituidosPor: async () => [],
    ajustesHeredados: async () => [],
    deshacer: async () => {},
    finDelUltimoTramo: async () => finDeTramo,
  };
  const traslado = new TrasladoDeLaDeuda({ documentos, traslados: puerto, auditoria });
  const cargo = documentos.sembrar({
    clienteId: cliente,
    origen: 'venta_de_control',
    tipo: 'comprobante_interno',
    totalCentavos: 5000,
  });
  const factura = {
    clienteId: cliente,
    clase: 'cargo',
    totalCentavos: 5000,
    sustituyeCargos: [cargo.id],
  } as DocumentoDeVentaParaDestino;
  return { traslado, factura, cargo, traslados, auditoria };
}

describe('regularizar comprobantes de control con una factura (§6.4)', () => {
  it('una factura que no regulariza nada no hace nada', async () => {
    const { traslado, factura } = armar();
    await expect(traslado.preparar({ ...factura, sustituyeCargos: undefined })).resolves.toBeNull();
  });

  it('hereda el vencimiento, traslada y deja rastro de cada comprobante y de cada ajuste', async () => {
    const { traslado, factura, cargo, traslados, auditoria } = armar();
    const preparado = await traslado.preparar(factura);
    expect(preparado!.vencimiento).toBe(cargo.vencimiento);
    await traslado.trasladar(preparado!, { ...cargo, id: 'factura', fechaEmision: '2026-05-01' });
    expect(traslados).toEqual([{ cargoIds: [cargo.id], destinoId: 'factura', sustituidoEl: '2026-05-01' }]);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({ registroId: cargo.id, accion: 'corregir' }),
      expect.objectContaining({ recurso: 'cuentas-por-cobrar.ajustes', registroId: 'ajuste', anterior: AJUSTE }),
    ]);
  });

  it('si los comprobantes ya habían estado en otra factura, entra cuando terminó ese tramo', async () => {
    const { traslado, factura } = armar(false, '2026-05-20');

    const preparado = await traslado.preparar({ ...factura, fechaEmision: '2026-05-01' });
    const posterior = await traslado.preparar({ ...factura, fechaEmision: '2026-06-01' });

    expect([preparado!.entrada, posterior!.entrada]).toEqual(['2026-05-20', '2026-06-01']);
  });

  it('con un castigo vigente no se traslada y el mensaje solo pide anular el castigo', async () => {
    const { traslado, factura } = armar(true);
    await expect(traslado.preparar(factura)).rejects.toMatchObject({
      codigo: 'regularizacion_con_castigo',
      message: 'Anule primero el castigo, con su motivo.',
    });
  });
});
