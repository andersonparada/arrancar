import { beforeEach, describe, expect, it } from 'vitest';
import { ContratoConCuotasDocumentadas, ContratoConCuotasVencidas } from '../../../dominio/errores-de-cuota.js';
import { armarCasosDeContratos, contrato, operador } from '../contratos/armar-contratos.soporte.js';

let armado: Awaited<ReturnType<typeof armarCasosDeContratos>>;

beforeEach(async () => {
  armado = await armarCasosDeContratos();
});

const cuotasDe = async (contratoId: string) =>
  (await armado.cuotas.todasDelContrato(contratoId)).map((cuota) => cuota.instantanea());

describe('editar un contrato', () => {
  it('regenera solo las cuotas pendientes que vencen desde hoy y respeta las demás', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const [enero] = await cuotasDe(id);
    await casos.marcar.ejecutar(operador, { cuotaId: enero!.id.valor, solicitud: { referencia: 'F-1' } });

    const { parcelas, abrirUsoCedido, ...datos } = contrato(base, { montoPorPeriodo: '2000' });
    await casos.editar.ejecutar(operador, { contratoId: id, solicitud: { ...datos, parcelas } });
    const cuotas = await cuotasDe(id);

    expect(abrirUsoCedido).toBe(true);
    expect(cuotas).toHaveLength(12);
    expect(cuotas[0]).toMatchObject({ estado: 'documentada', monto: '1500.00' });
    expect(cuotas[10]).toMatchObject({ vencimiento: '2026-11-05', monto: '1500.00' });
    expect(cuotas[11]).toMatchObject({ numero: 12, vencimiento: '2026-12-05', monto: '2000.00', estado: 'pendiente' });
  });

  it('deja en la auditoría el contrato anterior con sus cuotas', async () => {
    const { casos, base, auditoria } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const { parcelas, abrirUsoCedido: _, ...datos } = contrato(base, { montoPorPeriodo: '1800' });
    await casos.editar.ejecutar(operador, { contratoId: id, solicitud: { ...datos, parcelas } });

    const anterior = auditoria.entradas[0]?.anterior as { cuotas: unknown[] };
    expect(anterior.cuotas).toHaveLength(12);
  });
});

describe('terminar y anular', () => {
  it('terminar omite las cuotas pendientes que empiezan después de la fecha', async () => {
    const { casos, base, eventos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    await casos.terminar.ejecutar(operador, { contratoId: id, solicitud: { fecha: '2026-06-30', motivo: 'Venta' } });
    const cuotas = await cuotasDe(id);

    expect(cuotas.slice(0, 6).every(({ estado }) => estado === 'pendiente')).toBe(true);
    expect(cuotas.slice(6)).toHaveLength(6);
    expect(
      cuotas
        .slice(6)
        .every(({ estado, motivoDeOmision }) => estado === 'omitida' && motivoDeOmision === 'Contrato terminado'),
    ).toBe(true);
    expect(eventos.publicados.at(-1)?.datos).toMatchObject({ cuotasOmitidas: expect.arrayContaining([]) });
    expect((eventos.publicados.at(-1)?.datos as { cuotasOmitidas: string[] }).cuotasOmitidas).toHaveLength(6);
  });

  it('anular omite todas las pendientes; con una documentada no se anula', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const otro = await casos.registrar.ejecutar(
      operador,
      contrato(base, { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' }),
    );
    const [primera] = await cuotasDe(id);
    await casos.marcar.ejecutar(operador, { cuotaId: primera!.id.valor, solicitud: { referencia: null } });

    const anular = casos.anular.ejecutar(operador, { contratoId: id, solicitud: { motivo: 'Error' } });
    await expect(anular).rejects.toThrow(ContratoConCuotasDocumentadas);
    await casos.anular.ejecutar(operador, { contratoId: otro.id, solicitud: { motivo: 'Error' } });

    expect((await cuotasDe(otro.id)).every(({ estado }) => estado === 'omitida')).toBe(true);
  });
});

describe('eliminar', () => {
  it('no elimina con cuotas vencidas sin documentar ni con cuotas documentadas', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const vencidas = casos.eliminar.ejecutar(operador, id);
    await expect(vencidas).rejects.toThrow(ContratoConCuotasVencidas);

    const futuro = contrato(base, { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' });
    const { id: idFuturo } = await casos.registrar.ejecutar(operador, futuro);
    const [primera] = await cuotasDe(idFuturo);
    await casos.marcar.ejecutar(operador, { cuotaId: primera!.id.valor, solicitud: { referencia: null } });
    await expect(casos.eliminar.ejecutar(operador, idFuturo)).rejects.toThrow(ContratoConCuotasDocumentadas);
  });
});

describe('extender el calendario al listar', () => {
  it('agrega las cuotas que faltan a un contrato indefinido y no las repite', async () => {
    const { casos, base, dependencias } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base, { fechaDeFin: null }));
    expect(await cuotasDe(id)).toHaveLength(35);

    await casos.listar.ejecutar(operador, {});
    expect(await cuotasDe(id)).toHaveLength(35);

    dependencias.reloj.fecha = '2028-06-01';
    await casos.listar.ejecutar(operador, {});
    const extendido = await cuotasDe(id);
    await casos.listar.ejecutar(operador, {});

    expect(extendido).toHaveLength(54);
    expect(extendido[35]).toMatchObject({ numero: 36, periodoDesde: '2028-12-01' });
    expect(await cuotasDe(id)).toHaveLength(54);
  });

  it('no extiende un contrato con fecha de fin ni uno terminado', async () => {
    const { casos, base, dependencias } = armado;
    const fijo = await casos.registrar.ejecutar(operador, contrato(base));
    dependencias.reloj.fecha = '2028-06-01';
    await casos.listar.ejecutar(operador, {});

    expect(await cuotasDe(fijo.id)).toHaveLength(12);
  });
});
