import { beforeEach, describe, expect, it } from 'vitest';
import { DatoInvalido } from '../../../../core/compartido/dominio/errores.js';
import { CuotaNoDocumentada, CuotaNoPendiente } from '../../../dominio/errores-de-cuota.js';
import { armarCasosDeContratos, contrato, operador } from '../contratos/armar-contratos.soporte.js';

let armado: Awaited<ReturnType<typeof armarCasosDeContratos>>;

beforeEach(async () => {
  armado = await armarCasosDeContratos();
});

const cuotasDe = async (contratoId: string) =>
  (await armado.cuotas.todasDelContrato(contratoId)).map((cuota) => cuota.instantanea());

describe('el calendario al registrar', () => {
  it('genera una cuota pendiente por mes con el monto de la renta', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base));
    const cuotas = await cuotasDe(id);

    expect(cuotas).toHaveLength(12);
    expect(cuotas[0]).toMatchObject({ numero: 1, monto: '1500.00', cantidad: null, estado: 'pendiente' });
    expect(cuotas[11]).toMatchObject({ numero: 12, vencimiento: '2026-12-05' });
  });

  it('en especie por cantidad lleva la cantidad y en porcentaje de la cosecha, ni monto ni cantidad', async () => {
    const enCantidad = await armado.casos.registrar.ejecutar(
      operador,
      contrato(armado.base, {
        formaDeRenta: 'especie_cantidad',
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        cantidadPorPeriodo: '20',
        unidadDeEspecie: 'quintales',
        producto: 'maíz',
        periodicidad: 'anual',
      }),
    );
    const enPorcentaje = await armado.casos.registrar.ejecutar(
      operador,
      contrato(armado.base, {
        formaDeRenta: 'especie_porcentaje',
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        porcentajeDeCosecha: '50',
        producto: 'café',
        periodicidad: 'por_cosecha',
      }),
    );

    expect((await cuotasDe(enCantidad.id))[0]).toMatchObject({ monto: null, cantidad: '20' });
    expect(await cuotasDe(enPorcentaje.id)).toMatchObject([{ monto: null, cantidad: null }]);
  });

  it('un contrato gratuito no tiene cuotas', async () => {
    const { id } = await armado.casos.registrar.ejecutar(
      operador,
      contrato(armado.base, {
        clase: 'comodato',
        formaDeRenta: null,
        periodicidad: null,
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        diaDeVencimiento: null,
      }),
    );

    expect(await cuotasDe(id)).toEqual([]);
  });

  it('un contrato indefinido se calendariza 24 meses adelante de hoy', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base, { fechaDeFin: null }));

    expect(await cuotasDe(id)).toHaveLength(35);
  });
});

describe('marcar y desmarcar', () => {
  it('marca la cuota con su referencia y anuncia el cambio', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base));
    const [primera] = await cuotasDe(id);
    const marcada = await armado.casos.marcar.ejecutar(operador, {
      cuotaId: primera!.id.valor,
      solicitud: { referencia: 'FEL A-123 del Libro de compras' },
    });

    expect(marcada).toMatchObject({ estado: 'documentada', referencia: 'FEL A-123 del Libro de compras' });
    expect(marcada.marcadaEn).not.toBeNull();
    expect(armado.eventos.nombres().at(-1)).toBe('parcelas.cuota_marcada');
    expect(armado.eventos.publicados.at(-1)?.datos).toMatchObject({ estado: 'documentada', contratoId: id });
  });

  it('no marca dos veces ni una referencia de más de 150 caracteres', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base));
    const [primera, segunda] = await cuotasDe(id);
    await armado.casos.marcar.ejecutar(operador, { cuotaId: primera!.id.valor, solicitud: { referencia: null } });

    const otraVez = armado.casos.marcar.ejecutar(operador, {
      cuotaId: primera!.id.valor,
      solicitud: { referencia: null },
    });
    const larga = armado.casos.marcar.ejecutar(operador, {
      cuotaId: segunda!.id.valor,
      solicitud: { referencia: 'x'.repeat(151) },
    });
    await expect(otraVez).rejects.toThrow(CuotaNoPendiente);
    await expect(larga).rejects.toThrow(DatoInvalido);
  });

  it('desmarcar la devuelve a pendiente y deja en la auditoría cómo estaba', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base));
    const [primera] = await cuotasDe(id);
    const cuotaId = primera!.id.valor;
    await armado.casos.marcar.ejecutar(operador, { cuotaId, solicitud: { referencia: 'Recibo 9' } });
    const devuelta = await armado.casos.desmarcar.ejecutar(operador, cuotaId);

    expect(devuelta).toMatchObject({ estado: 'pendiente', referencia: null, marcadaEn: null });
    expect(armado.auditoria.acciones()).toEqual(['parcelas.cuotas-de-renta:devolver']);
    expect(armado.auditoria.entradas[0]?.anterior).toMatchObject({ estado: 'documentada', referencia: 'Recibo 9' });
    await expect(armado.casos.desmarcar.ejecutar(operador, cuotaId)).rejects.toThrow(CuotaNoDocumentada);
  });
});

describe('omitir', () => {
  it('deja la cuota fuera con su motivo y audita «anular»', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base));
    const [primera] = await cuotasDe(id);
    const cuotaId = primera!.id.valor;
    const omitida = await armado.casos.omitir.ejecutar(operador, { cuotaId, solicitud: { motivo: 'Renta condonada' } });

    expect(omitida).toMatchObject({ estado: 'omitida', motivoDeOmision: 'Renta condonada' });
    expect(armado.auditoria.acciones()).toEqual(['parcelas.cuotas-de-renta:anular']);
    const marcar = armado.casos.marcar.ejecutar(operador, { cuotaId, solicitud: { referencia: null } });
    await expect(marcar).rejects.toThrow(CuotaNoPendiente);
  });

  it('exige el motivo', async () => {
    const { id } = await armado.casos.registrar.ejecutar(operador, contrato(armado.base));
    const [primera] = await cuotasDe(id);
    const omitir = armado.casos.omitir.ejecutar(operador, {
      cuotaId: primera!.id.valor,
      solicitud: { motivo: '   ' },
    });

    await expect(omitir).rejects.toThrow(DatoInvalido);
  });
});
