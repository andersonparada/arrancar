import { beforeEach, describe, expect, it } from 'vitest';
import {
  CambioDeLocalidadOClaseDeContrato,
  CambioQueDescuadraElUsoCedido,
  ContratoNoVigente,
} from '../../../dominio/errores-de-contrato.js';
import { armarCasosDeContratos, contrato, operador } from './armar-contratos.soporte.js';

let armado = {} as Awaited<ReturnType<typeof armarCasosDeContratos>>;

beforeEach(async () => {
  armado = await armarCasosDeContratos();
});

describe('editar un contrato', () => {
  it('cambia las condiciones, conserva el número y deja en la auditoría cómo estaba', async () => {
    const { casos, base, auditoria } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const cambiado = await casos.editar.ejecutar(operador, {
      contratoId: id,
      solicitud: contrato(base, { montoPorPeriodo: '1800.50' }),
    });

    expect(cambiado).toMatchObject({ numero: 1, montoPorPeriodo: '1800.50' });
    expect(auditoria.acciones()).toEqual(['parcelas.contratos:corregir']);
    expect(auditoria.entradas[0]?.anterior).toMatchObject({ montoPorPeriodo: '1500.00' });
  });

  it('las cuotas conservadas guardan la moneda con que nacieron y el evento las lleva así', async () => {
    const { casos, base, cuotas, eventos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const primera = (await cuotas.todasDelContrato(id))[0];
    primera?.marcar({ referencia: 'FEL A-1', usuarioId: operador.usuarioId, cuando: new Date() });
    if (primera) await cuotas.guardar(primera);
    await casos.editar.ejecutar(operador, {
      contratoId: id,
      solicitud: contrato(base, { moneda: 'USD', montoPorPeriodo: '200' }),
    });

    const guardadas = (await cuotas.todasDelContrato(id)).map((cuota) => cuota.instantanea());
    expect(guardadas[0]).toMatchObject({ estado: 'documentada', moneda: 'GTQ', monto: '1500.00' });
    expect(guardadas.at(-1)).toMatchObject({ estado: 'pendiente', moneda: 'USD', monto: '200.00' });
    const ultimo = eventos.publicados.at(-1)?.datos as { cuotas: Array<{ moneda: string | null }> };
    expect(ultimo.cuotas.map((c) => c.moneda)).toContain('GTQ');
    expect(ultimo.cuotas.map((c) => c.moneda)).toContain('USD');
  });

  it('las cuotas conservadas guardan la forma de renta y el porcentaje con que nacieron', async () => {
    const { casos, base, cuotas } = armado;
    const enPorcentaje = {
      formaDeRenta: 'especie_porcentaje' as const,
      montoPorPeriodo: null,
      moneda: null,
      montoIncluyeIva: null,
      porcentajeDeCosecha: '30',
      producto: 'maíz',
      periodicidad: 'anual' as const,
    };
    const { id } = await casos.registrar.ejecutar(operador, contrato(base, enPorcentaje));
    const primera = (await cuotas.todasDelContrato(id))[0];
    primera?.marcar({ referencia: 'FEL A-1', usuarioId: operador.usuarioId, cuando: new Date() });
    if (primera) await cuotas.guardar(primera);
    await casos.editar.ejecutar(operador, { contratoId: id, solicitud: contrato(base) });

    const guardadas = (await cuotas.todasDelContrato(id)).map((cuota) => cuota.instantanea());
    expect(guardadas[0]).toMatchObject({
      estado: 'documentada',
      formaDeRenta: 'especie_porcentaje',
      porcentajeDeCosecha: '30',
      producto: 'maíz',
      monto: null,
    });
  });

  it('no cambia la localidad ni la clase, ni edita uno terminado', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const otraClase = casos.editar.ejecutar(operador, {
      contratoId: id,
      solicitud: contrato(base, { clase: 'aparceria' }),
    });
    await expect(otraClase).rejects.toThrow(CambioDeLocalidadOClaseDeContrato);
    await casos.terminar.ejecutar(operador, {
      contratoId: id,
      solicitud: { fecha: '2026-03-31', motivo: 'Acuerdo' },
    });
    const terminado = casos.editar.ejecutar(operador, { contratoId: id, solicitud: contrato(base) });

    await expect(terminado).rejects.toThrow(ContratoNoVigente);
  });

  it('un otorgado con uso cedido no cambia de parcelas ni de inicio, pero sí de monto', async () => {
    const { casos, base, segundaParcelaId } = armado;
    const otorgado = (cambios = {}) => contrato(base, { lado: 'otorgado', ...cambios });
    const { id } = await casos.registrar.ejecutar(operador, otorgado());
    const masParcelas = {
      parcelas: [...base.parcelaIds, segundaParcelaId].map((parcelaId) => ({ parcelaId, superficieM2: null })),
    };

    await expect(casos.editar.ejecutar(operador, { contratoId: id, solicitud: otorgado(masParcelas) })).rejects.toThrow(
      CambioQueDescuadraElUsoCedido,
    );
    await expect(
      casos.editar.ejecutar(operador, { contratoId: id, solicitud: otorgado({ fechaDeInicio: '2026-02-01' }) }),
    ).rejects.toThrow(CambioQueDescuadraElUsoCedido);
    const ficha = await casos.editar.ejecutar(operador, {
      contratoId: id,
      solicitud: otorgado({ montoPorPeriodo: '1700' }),
    });
    expect(ficha.montoPorPeriodo).toBe('1700.00');
  });

  it('un recibido, sin uso cedido, sí cambia de parcelas', async () => {
    const { casos, base, segundaParcelaId } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const parcelas = [{ parcelaId: segundaParcelaId, superficieM2: null }];
    const ficha = await casos.editar.ejecutar(operador, { contratoId: id, solicitud: contrato(base, { parcelas }) });

    expect(ficha.parcelas.map((p) => p.parcelaId)).toEqual([segundaParcelaId]);
  });

  it('conserva el nombre de la contraparte si no cambió, aunque el tercero se renombre', async () => {
    const { casos, base, referencias } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    referencias.terceros.set(base.contraparteId, 'Juan P. Pérez');
    const ficha = await casos.editar.ejecutar(operador, { contratoId: id, solicitud: contrato(base) });

    expect(ficha.contraparte).toBe('Juan Pérez');
  });
});

describe('terminar, anular y eliminar', () => {
  it('terminar guarda la fecha y el motivo, audita «cerrar» y anuncia el evento', async () => {
    const { casos, base, auditoria, eventos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const ficha = await casos.terminar.ejecutar(operador, {
      contratoId: id,
      solicitud: { fecha: '2026-05-31', motivo: 'Venta de la finca' },
    });

    expect(ficha).toMatchObject({ estado: 'terminado', fechaDeTerminacion: '2026-05-31', debeInscribirse: false });
    expect(auditoria.acciones()).toEqual(['parcelas.contratos:cerrar']);
    expect(eventos.nombres().at(-1)).toBe('parcelas.contrato_terminado');
  });

  it('no termina antes del inicio ni uno ya terminado', async () => {
    const { casos, base } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const antes = casos.terminar.ejecutar(operador, {
      contratoId: id,
      solicitud: { fecha: '2025-12-31', motivo: 'x' },
    });
    await casos.terminar.ejecutar(operador, {
      contratoId: id,
      solicitud: { fecha: '2026-05-31', motivo: 'Venta' },
    });
    const otraVez = casos.terminar.ejecutar(operador, {
      contratoId: id,
      solicitud: { fecha: '2026-06-30', motivo: 'Venta' },
    });

    await expect(antes).rejects.toThrow();
    await expect(otraVez).rejects.toThrow(ContratoNoVigente);
  });

  it('anular deja el rastro con su motivo y audita «anular»', async () => {
    const { casos, base, auditoria, eventos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base));
    const ficha = await casos.anular.ejecutar(operador, { contratoId: id, solicitud: { motivo: 'Duplicado' } });

    expect(ficha).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Duplicado' });
    expect(auditoria.acciones()).toEqual(['parcelas.contratos:anular']);
    expect(eventos.nombres().at(-1)).toBe('parcelas.contrato_anulado');
  });

  it('eliminar quita un contrato vigente y deja su DTO en la auditoría; uno terminado no se elimina', async () => {
    const { casos, base, auditoria, contratos } = armado;
    const futuro = { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' };
    const { id } = await casos.registrar.ejecutar(operador, contrato(base, futuro));
    const terminado = await casos.registrar.ejecutar(
      operador,
      contrato(base, { fechaDeInicio: '2025-01-01', fechaDeFin: '2025-12-31' }),
    );
    await casos.terminar.ejecutar(operador, {
      contratoId: terminado.id,
      solicitud: { fecha: '2025-06-30', motivo: 'Venta' },
    });
    await casos.eliminar.ejecutar(operador, id);

    expect(auditoria.acciones()).toContain('parcelas.contratos:eliminar');
    expect(contratos.registros.has(id)).toBe(false);
    await expect(casos.eliminar.ejecutar(operador, terminado.id)).rejects.toThrow(ContratoNoVigente);
  });
});

describe('listar y obtener', () => {
  it('lista con las banderas de inscripción y filtra por lado', async () => {
    const { casos, base } = armado;
    await casos.registrar.ejecutar(
      operador,
      contrato(base, {
        clase: 'usufructo',
        formaDeRenta: null,
        periodicidad: null,
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        diaDeVencimiento: null,
      }),
    );
    await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));

    const todos = await casos.listar.ejecutar(operador, {});
    const recibidos = await casos.listar.ejecutar(operador, { lado: 'recibido' });

    expect(todos).toHaveLength(2);
    expect(recibidos.map(({ clase, debeInscribirse }) => [clase, debeInscribirse])).toEqual([['usufructo', true]]);
  });
});
