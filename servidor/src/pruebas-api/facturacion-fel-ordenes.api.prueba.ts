import { beforeAll, describe, expect, it } from 'vitest';
import { mediador } from '../modulos/core/mediador/contexto.js';
import {
  emitir,
  enLaFinca,
  fincaDePractica,
  operadorDeLaFinca,
  pedidoDeEmision,
  type FincaDePractica,
} from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'felordenes', nit: '1234567-9' });
});

const solicitudesDe = (documentoId: string) =>
  comoPropietario<{ id: string; estado: string; tipo_dte: string; xml_enviado: string }>(
    `select s.id, s.estado, s.tipo_dte, c.xml_enviado from facturacion_fel.solicitudes s
       join facturacion_fel.contenidos_de_solicitud c on c.solicitud_id = s.id
      where s.documento_dueno_id = $1`,
    [documentoId],
  );

const cancelar = (solicitudId: string) =>
  mediador.enviar(operadorDeLaFinca(finca), 'facturacion-fel.cancelar', { solicitudId });

describe('órdenes de Factura electrónica', () => {
  it('encola con el XML y pedir dos veces lo mismo devuelve la misma', async () => {
    const primera = await emitir(finca);
    const repetida = await emitir(finca, primera);

    expect(repetida.solicitudId).toBe(primera.solicitudId);
    const [fila] = await solicitudesDe(primera.documentoId);
    expect(fila).toMatchObject({ id: primera.solicitudId, estado: 'pendiente', tipo_dte: 'FACT' });
    expect(fila!.xml_enviado).toContain('dte:GTDocumento');
    const otra = { ...primera, documento: { ...primera.documento, fechaDeEntrega: '2027-01-05' } };
    await expect(emitir(finca, otra)).rejects.toMatchObject({ codigo: 'solicitud_en_curso' });
  });

  it('dos pedidos a la vez del mismo documento dejan una sola solicitud', async () => {
    const pedido = pedidoDeEmision(finca);

    const resultados = await Promise.allSettled([emitir(finca, pedido), emitir(finca, pedido)]);

    expect(resultados.some((uno) => uno.status === 'fulfilled')).toBe(true);
    expect(await solicitudesDe(pedido.documentoId)).toHaveLength(1);
  });

  it('se deshace junto con la transacción del dueño', async () => {
    const pedido = pedidoDeEmision(finca);

    const fallo = enLaFinca(finca, async () => {
      await emitir(finca, pedido);
      throw new Error('la venta falló');
    });

    await expect(fallo).rejects.toThrow('la venta falló');
    expect(await solicitudesDe(pedido.documentoId)).toHaveLength(0);
  });

  it('rechaza antes de encolar lo que no se puede facturar', async () => {
    const pedido = pedidoDeEmision(finca);
    const conOtroRegimen = { ...pedido.documento.emisor, regimenIva: 'pequeno_contribuyente' };
    const otroNit = { ...pedido.documento.emisor, nit: '76543218' };

    await expect(
      emitir(finca, { ...pedido, documento: { ...pedido.documento, emisor: conOtroRegimen } }),
    ).rejects.toMatchObject({ codigo: 'regimen_no_coincide' });
    await expect(
      emitir(finca, { ...pedido, documento: { ...pedido.documento, emisor: otroNit } }),
    ).rejects.toMatchObject({ codigo: 'conexion_no_disponible' });
    expect(await solicitudesDe(pedido.documentoId)).toHaveLength(0);
  });

  it('cancela solo lo que no ha salido, y deja rastro', async () => {
    const una = await emitir(finca);

    await cancelar(una.solicitudId);
    await cancelar(una.solicitudId);

    const [fila] = await solicitudesDe(una.documentoId);
    expect(fila!.estado).toBe('cancelada');
    const rastro = await comoPropietario('select 1 from core.auditoria where registro_id = $1', [una.solicitudId]);
    expect(rastro).toHaveLength(1);
  });

  it('cancelar y tomar a la vez: gana uno solo', async () => {
    await comoPropietario(`update facturacion_fel.solicitudes set estado = 'cancelada' where estado = 'pendiente'`, []);
    for (let vuelta = 0; vuelta < 5; vuelta += 1) {
      const una = await emitir(finca);

      const [cancelacion] = await Promise.allSettled([
        cancelar(una.solicitudId),
        comoPropietario(`select * from facturacion_fel.tomar_solicitudes(10, 60, 10, '{}')`, []),
      ]);

      const [fila] = await solicitudesDe(una.documentoId);
      expect(fila!.estado).toBe(cancelacion.status === 'fulfilled' ? 'cancelada' : 'enviando');
    }
  });
});
