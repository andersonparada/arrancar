import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ContraparteDeOtraCuenta,
  ParcelaDeContratoDeOtraLocalidad,
  ParcelasDeContratoInvalidas,
  RentaIncoherenteConLaClase,
} from '../../../dominio/errores-de-contrato.js';
import { UsoDeUnContrato } from '../../../dominio/errores-de-uso.js';
import { AbrirUso } from '../usos/abrir-uso.js';
import { armarCasosDeContratos, contrato, operador } from './armar-contratos.soporte.js';
import { notasDeContrato } from '../../../dominio/notas-de-contrato.js';

let armado = {} as Awaited<ReturnType<typeof armarCasosDeContratos>>;

beforeEach(async () => {
  armado = await armarCasosDeContratos();
});

describe('registrar un contrato', () => {
  it('lo numera, lo guarda con el nombre de la contraparte y anuncia el evento', async () => {
    const { casos, base, eventos } = armado;
    const primero = await casos.registrar.ejecutar(operador, contrato(base));
    const segundo = await casos.registrar.ejecutar(
      operador,
      contrato(base, { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' }),
    );

    expect(primero).toMatchObject({
      numero: 1,
      contraparte: 'Juan Pérez',
      estado: 'vigente',
      montoPorPeriodo: '1500.00',
    });
    expect(primero.parcelas.map(({ codigo }) => codigo)).toEqual(['P1']);
    expect(segundo.numero).toBe(2);
    expect(eventos.nombres()).toEqual(['parcelas.contrato_registrado', 'parcelas.contrato_registrado']);
    expect(eventos.publicados[0]?.datos).toMatchObject({ montoPorPeriodoCentavos: 150000, moneda: 'GTQ' });
    const { cuotas } = eventos.publicados[0]!.datos as { cuotas: Array<Record<string, unknown>> };
    expect(cuotas).toHaveLength(12);
    expect(cuotas[0]).toMatchObject({ vencimiento: '2026-01-05', montoCentavos: 150000, periodoHasta: '2026-01-31' });
  });

  it('trae las notas fijas y la del arrendador sin FEL solo en los recibidos', async () => {
    const { casos, base } = armado;
    const recibido = await casos.registrar.ejecutar(operador, contrato(base));
    const otorgado = await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));

    expect(recibido.notas).toHaveLength(2);
    expect(recibido.notas[0]).toContain('Parcelas no calcula impuestos');
    expect(otorgado.notas).toHaveLength(1);
  });

  it('la nota de permuta sale solo si la renta se paga en especie, y la del IVA con cualquier renta', () => {
    const notaFiscal = (formaDeRenta: 'dinero' | 'especie_cantidad' | 'especie_porcentaje' | null) =>
      notasDeContrato({ lado: 'otorgado', iusiACargoDe: 'arrendador', formaDeRenta })[0];

    expect(notaFiscal('dinero')).not.toContain('permuta');
    expect(notaFiscal(null)).not.toContain('permuta');
    expect(notaFiscal('especie_cantidad')).toContain('permuta');
    expect(notaFiscal('especie_cantidad')).not.toContain('contingente');
    expect(notaFiscal('especie_porcentaje')).toMatch(/permuta.*contingente/);
    expect(notaFiscal('dinero')).toContain('grava la Ley del IVA (art. 3, numeral 4)');
    expect(notaFiscal(null)).not.toContain('IVA');
  });

  it('con el IUSI a cargo del arrendatario agrega la nota de la mayor renta', async () => {
    const { casos, base } = armado;
    const ficha = await casos.registrar.ejecutar(operador, contrato(base, { iusiACargoDe: 'arrendatario' }));

    expect(ficha.notas.at(-1)).toContain('mayor renta del arrendador');
  });

  it('avisa que debe inscribirse y pide escritura pública, sin bloquear', async () => {
    const { casos, base } = armado;
    const ficha = await casos.registrar.ejecutar(operador, contrato(base, { fechaDeFin: '2029-01-01' }));

    expect(ficha.debeInscribirse).toBe(true);
    expect(ficha.avisos.join(' ')).toContain('escritura pública');
  });

  it('avisa si otro contrato recibido y vigente cubre la misma parcela en las mismas fechas', async () => {
    const { casos, base } = armado;
    await casos.registrar.ejecutar(operador, contrato(base));
    const segundo = await casos.registrar.ejecutar(operador, contrato(base, { fechaDeInicio: '2026-06-01' }));

    expect(segundo.avisos.join(' ')).toContain('contrato recibido 1');
  });

  it('rechaza una contraparte que no es un tercero de la cuenta', async () => {
    const { casos, base } = armado;
    const sinTercero = casos.registrar.ejecutar(operador, contrato({ ...base, contraparteId: randomUUID() }));

    await expect(sinTercero).rejects.toThrow(ContraparteDeOtraCuenta);
  });

  it('rechaza parcelas de otra localidad, repetidas o ninguna', async () => {
    const { casos, base, segundaParcelaId } = armado;
    const otraLocalidad = casos.registrar.ejecutar(operador, contrato({ ...base, localidadId: randomUUID() }));
    const repetidas = casos.registrar.ejecutar(
      operador,
      contrato({ ...base, parcelaIds: [base.parcelaIds[0]!, base.parcelaIds[0]!] }),
    );
    const ninguna = casos.registrar.ejecutar(operador, contrato({ ...base, parcelaIds: [] }));
    const dos = await casos.registrar.ejecutar(
      operador,
      contrato({ ...base, parcelaIds: [...base.parcelaIds, segundaParcelaId] }),
    );

    await expect(otraLocalidad).rejects.toThrow(ParcelaDeContratoDeOtraLocalidad);
    await expect(repetidas).rejects.toThrow(ParcelasDeContratoInvalidas);
    await expect(ninguna).rejects.toThrow(ParcelasDeContratoInvalidas);
    expect(dos.parcelas).toHaveLength(2);
  });

  it('la renta debe ser coherente con la clase: el comodato no lleva; el arrendamiento la necesita', async () => {
    const { casos, base } = armado;
    const comodatoConRenta = casos.registrar.ejecutar(operador, contrato(base, { clase: 'comodato' }));
    const arrendamientoSinRenta = casos.registrar.ejecutar(
      operador,
      contrato(base, {
        formaDeRenta: null,
        periodicidad: null,
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
      }),
    );
    const comodato = await casos.registrar.ejecutar(
      operador,
      contrato(base, {
        clase: 'comodato',
        formaDeRenta: null,
        periodicidad: null,
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        diaDeVencimiento: null,
      }),
    );

    await expect(comodatoConRenta).rejects.toThrow(RentaIncoherenteConLaClase);
    await expect(arrendamientoSinRenta).rejects.toThrow(RentaIncoherenteConLaClase);
    expect(comodato.formaDeRenta).toBeNull();
  });

  it('la renta en especie lleva su cantidad, unidad y producto; el porcentaje, su producto', async () => {
    const { casos, base } = armado;
    const enEspecie = await casos.registrar.ejecutar(
      operador,
      contrato(base, {
        formaDeRenta: 'especie_cantidad',
        periodicidad: 'por_cosecha',
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        cantidadPorPeriodo: '20',
        unidadDeEspecie: 'quintales',
        producto: 'maíz',
      }),
    );
    const sinProducto = casos.registrar.ejecutar(
      operador,
      contrato(base, {
        formaDeRenta: 'especie_porcentaje',
        periodicidad: 'por_cosecha',
        montoPorPeriodo: null,
        moneda: null,
        montoIncluyeIva: null,
        porcentajeDeCosecha: '50',
      }),
    );

    expect(enEspecie).toMatchObject({ cantidadPorPeriodo: '20', producto: 'maíz', montoPorPeriodo: null });
    await expect(sinProducto).rejects.toThrow(RentaIncoherenteConLaClase);
  });
});

describe('el uso cedido de un contrato otorgado', () => {
  it('abre cedida_a_terceros en sus parcelas desde el inicio, ligado al contrato', async () => {
    const { casos, base, usos } = armado;
    const ficha = await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));
    const [uso] = await usos.listar(base.parcelaIds[0]!);

    expect(uso).toMatchObject({ uso: 'cedida_a_terceros', desde: '2026-01-01', hasta: null, contratoId: ficha.id });
  });

  it('no lo abre si no se pide ni en los recibidos', async () => {
    const { casos, base, usos } = armado;
    await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado', abrirUsoCedido: false }));
    await casos.registrar.ejecutar(operador, contrato(base, { lado: 'recibido' }));

    expect(await usos.listar(base.parcelaIds[0]!)).toHaveLength(0);
  });

  it('al terminar el contrato cierra el uso cedido ese día', async () => {
    const { casos, base, usos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));
    await casos.terminar.ejecutar(operador, {
      contratoId: id,
      solicitud: { fecha: '2026-06-30', motivo: 'El arrendatario se fue' },
    });

    expect((await usos.listar(base.parcelaIds[0]!))[0]).toMatchObject({ hasta: '2026-06-30' });
  });

  it('al anular el contrato quita el uso cedido que abrió', async () => {
    const { casos, base, usos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));
    await casos.anular.ejecutar(operador, { contratoId: id, solicitud: { motivo: 'Se registró por error' } });

    expect(await usos.listar(base.parcelaIds[0]!)).toHaveLength(0);
  });

  it('al terminar el contrato siempre cierra el uso cedido, así no queda trabado', async () => {
    const { casos, base, usos } = armado;
    const { id } = await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));
    await casos.terminar.ejecutar(operador, { contratoId: id, solicitud: { fecha: '2026-06-30', motivo: 'Fin' } });

    expect((await usos.listar(base.parcelaIds[0]!))[0]).toMatchObject({ hasta: '2026-06-30', contratoId: id });
  });

  it('abrir otro uso no cierra a mano el uso cedido de un contrato vigente', async () => {
    const { casos, base, usos, dependencias } = armado;
    await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));
    const solicitud = {
      uso: 'pastoreo' as const,
      detalle: null,
      desde: '2026-03-01',
      hasta: null,
      licenciaInab: null,
      observaciones: null,
    };
    const abrir = new AbrirUso(dependencias).ejecutar(operador, { parcelaId: base.parcelaIds[0]!, solicitud });

    await expect(abrir).rejects.toThrow(UsoDeUnContrato);
    expect((await usos.listar(base.parcelaIds[0]!))[0]).toMatchObject({ hasta: null });
  });

  it('anular o eliminar el contrato deja cada uso quitado en la auditoría', async () => {
    const { casos, base, auditoria } = armado;
    const anulado = await casos.registrar.ejecutar(operador, contrato(base, { lado: 'otorgado' }));
    await casos.anular.ejecutar(operador, { contratoId: anulado.id, solicitud: { motivo: 'Error' } });
    const futuro = { lado: 'otorgado' as const, fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31' };
    const otro = await casos.registrar.ejecutar(operador, contrato(base, futuro));
    await casos.eliminar.ejecutar(operador, otro.id);

    const quitados = auditoria.entradas.filter(({ recurso }) => recurso === 'parcelas.usos');
    expect(quitados).toHaveLength(2);
    expect(quitados[0]).toMatchObject({
      accion: 'eliminar',
      anterior: { uso: 'cedida_a_terceros', contratoId: anulado.id },
    });
  });
});
