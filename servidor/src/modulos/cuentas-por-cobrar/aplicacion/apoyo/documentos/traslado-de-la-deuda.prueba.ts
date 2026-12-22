import { describe, expect, it } from 'vitest';
import { AuditoriaEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DocumentoDeVentaParaDestino } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { DocumentosEnMemoria } from '../../../pruebas/dobles-de-cartera.js';
import type { TrasladosDeDeuda } from '../../puertos/puertos-de-documentos.js';
import { TrasladoDeLaDeuda } from './traslado-de-la-deuda.js';

const cliente = crypto.randomUUID();

function armar(conCastigo = false) {
  const documentos = new DocumentosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const traslados: unknown[] = [];
  const puerto: TrasladosDeDeuda = {
    tienenCastigosOAjustes: async () => conCastigo,
    trasladar: async (traslado) => void traslados.push(traslado),
    sustituyeCargos: async () => false,
  };
  const traslado = new TrasladoDeLaDeuda({ documentos, traslados: puerto, auditoria });
  const cargo = documentos.sembrar({ clienteId: cliente, origen: 'venta_de_control', totalCentavos: 5000 });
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

  it('hereda el vencimiento, traslada y deja rastro de cada comprobante', async () => {
    const { traslado, factura, cargo, traslados, auditoria } = armar();
    const preparado = await traslado.preparar(factura);
    expect(preparado!.vencimiento).toBe(cargo.vencimiento);
    await traslado.trasladar(preparado!, { ...cargo, id: 'factura', fechaEmision: '2026-05-01' });
    expect(traslados).toEqual([{ cargoIds: [cargo.id], destinoId: 'factura', sustituidoEl: '2026-05-01' }]);
    expect(auditoria.entradas).toEqual([expect.objectContaining({ registroId: cargo.id, accion: 'corregir' })]);
  });

  it('con un castigo o un ajuste vigente no se traslada', async () => {
    const { traslado, factura } = armar(true);
    await expect(traslado.preparar(factura)).rejects.toMatchObject({ codigo: 'regularizacion_con_castigo' });
  });
});
