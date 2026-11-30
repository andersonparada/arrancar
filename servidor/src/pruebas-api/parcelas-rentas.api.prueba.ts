import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CONTRATOS as RUTA,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
  cuerpoDeContrato,
} from './soporte/escenario-de-contratos.js';

const RENTAS = '/api/parcelas/rentas';
/** Fechas lejanas: las cuotas no vencen nunca mientras corren las pruebas. */
const FUTURO = { fechaDeInicio: '2090-01-01', fechaDeFin: '2090-12-31' };

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; contraparteId: string; parcelaIds: string[] };
let tipoId: string;
let contador = 0;

type Cuota = { id: string; numero: number; estado: string; vencimiento: string; monto: string | null };

const registrar = async (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  const parcelaId = await crearParcelaDePrueba(
    cuenta.propietario,
    { localidadId: base.localidadId, tipoId },
    `RE-${contador}`,
  );
  const creado = await cuenta.propietario.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds: [parcelaId] }, cambios));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo as { id: string; cuotas: Cuota[] };
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con rentas',
    usuario: 'propietariorentas',
    modulos: ['terceros', 'parcelas'],
  });
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'RE-1'),
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de Rentas'),
    parcelaIds: [],
  };
});

describe('el calendario en la ficha', () => {
  it('registrar genera una cuota pendiente por mes con su vencimiento y su monto', async () => {
    const contrato = await registrar(FUTURO);

    expect(contrato.cuotas).toHaveLength(12);
    expect(contrato.cuotas[0]).toMatchObject({
      numero: 1,
      estado: 'pendiente',
      vencimiento: '2090-01-05',
      monto: '1500.00',
    });
    const ficha = await cuenta.propietario.get(`${RUTA}/${contrato.id}`);
    expect(ficha.cuerpo.cuotas).toHaveLength(12);
  });

  it('un comodato no tiene cuotas y una renta en porcentaje de la cosecha tiene una sin monto', async () => {
    const comodato = await registrar({
      clase: 'comodato',
      formaDeRenta: null,
      periodicidad: null,
      montoPorPeriodo: null,
      moneda: null,
      montoIncluyeIva: null,
      diaDeVencimiento: null,
    });
    const aparceria = await registrar({
      clase: 'aparceria',
      formaDeRenta: 'especie_porcentaje',
      periodicidad: 'por_cosecha',
      porcentajeDeCosecha: '50',
      producto: 'maíz',
      montoPorPeriodo: null,
      moneda: null,
      montoIncluyeIva: null,
    });

    expect(comodato.cuotas).toEqual([]);
    expect(aparceria.cuotas).toHaveLength(1);
    expect(aparceria.cuotas[0]).toMatchObject({ monto: null, cantidad: null });
  });

  it('editar regenera las pendientes futuras con el monto nuevo', async () => {
    const contrato = await registrar(FUTURO);
    const parcelaIds = (await cuenta.propietario.get(`${RUTA}/${contrato.id}`)).cuerpo.parcelas.map(
      ({ parcelaId }: { parcelaId: string }) => parcelaId,
    );
    const editado = await cuenta.propietario.put(
      `${RUTA}/${contrato.id}`,
      cuerpoDeContrato({ ...base, parcelaIds }, { ...FUTURO, montoPorPeriodo: '2000' }),
    );

    expect(editado.cuerpo.cuotas).toHaveLength(12);
    expect(editado.cuerpo.cuotas.every(({ monto }: Cuota) => monto === '2000.00')).toBe(true);
  });

  it('la cuota documentada conserva su moneda aunque el contrato se edite a otra', async () => {
    const contrato = await registrar(FUTURO);
    const parcelaIds = (await cuenta.propietario.get(`${RUTA}/${contrato.id}`)).cuerpo.parcelas.map(
      ({ parcelaId }: { parcelaId: string }) => parcelaId,
    );
    await cuenta.propietario.post(`${RENTAS}/${contrato.cuotas[0]!.id}/marcar`, { referencia: 'FEL A-1' });
    await cuenta.propietario.put(
      `${RUTA}/${contrato.id}`,
      cuerpoDeContrato({ ...base, parcelaIds }, { ...FUTURO, moneda: 'USD', montoPorPeriodo: '200' }),
    );
    const lista = await cuenta.propietario.get(`${RENTAS}?contratoId=${contrato.id}`);

    expect(lista.estado, JSON.stringify(lista.cuerpo)).toBe(200);
    const cuotas = lista.cuerpo.filas ?? lista.cuerpo;
    expect(cuotas[0]).toMatchObject({ estado: 'documentada', moneda: 'GTQ', monto: '1500.00' });
    expect(cuotas[1]).toMatchObject({ estado: 'pendiente', moneda: 'USD', monto: '200.00' });
  });

  it('la cuota documentada conserva su forma de renta y su porcentaje aunque el contrato se edite', async () => {
    const porcentaje = {
      ...FUTURO,
      formaDeRenta: 'especie_porcentaje',
      periodicidad: 'anual',
      porcentajeDeCosecha: '30',
      producto: 'Maíz',
      montoPorPeriodo: null,
      moneda: null,
      montoIncluyeIva: null,
    };
    const contrato = await registrar(porcentaje);
    const parcelaIds = (await cuenta.propietario.get(`${RUTA}/${contrato.id}`)).cuerpo.parcelas.map(
      ({ parcelaId }: { parcelaId: string }) => parcelaId,
    );
    await cuenta.propietario.post(`${RENTAS}/${contrato.cuotas[0]!.id}/marcar`, { referencia: 'Acta 1' });
    const editado = await cuenta.propietario.put(
      `${RUTA}/${contrato.id}`,
      cuerpoDeContrato({ ...base, parcelaIds }, { ...FUTURO, periodicidad: 'anual' }),
    );
    expect(editado.estado, JSON.stringify(editado.cuerpo)).toBe(200);
    const lista = await cuenta.propietario.get(`${RENTAS}?contratoId=${contrato.id}`);
    const cuotas = lista.cuerpo.filas ?? lista.cuerpo;

    expect(cuotas[0]).toMatchObject({
      estado: 'documentada',
      formaDeRenta: 'especie_porcentaje',
      porcentajeDeCosecha: '30.00',
      monto: null,
      moneda: null,
    });
  });
});

describe('marcar, desmarcar y omitir', () => {
  it('marca con referencia, desmarca dejando el rastro y omite con su motivo', async () => {
    const contrato = await registrar(FUTURO);
    const [primera, segunda] = contrato.cuotas;

    const marcada = await cuenta.propietario.post(`${RENTAS}/${primera!.id}/marcar`, { referencia: 'FEL A-123' });
    const otraVez = await cuenta.propietario.post(`${RENTAS}/${primera!.id}/marcar`, {});
    const devuelta = await cuenta.propietario.post(`${RENTAS}/${primera!.id}/desmarcar`);
    const omitida = await cuenta.propietario.post(`${RENTAS}/${segunda!.id}/omitir`, { motivo: 'Renta condonada' });
    const sinMotivo = await cuenta.propietario.post(`${RENTAS}/${contrato.cuotas[2]!.id}/omitir`, {});
    const auditoria = await comoPropietario<{ accion: string; recurso: string }>(
      'select accion, recurso from core.auditoria where registro_id = any($1) order by accion',
      [[primera!.id, segunda!.id]],
    );

    expect(marcada.cuerpo).toMatchObject({ estado: 'documentada', referencia: 'FEL A-123' });
    expect(otraVez.estado).toBe(422);
    expect(otraVez.cuerpo.error.codigo).toBe('cuota_no_pendiente');
    expect(devuelta.cuerpo).toMatchObject({ estado: 'pendiente', referencia: null, marcadaEn: null });
    expect(omitida.cuerpo).toMatchObject({ estado: 'omitida', motivoDeOmision: 'Renta condonada' });
    expect(sinMotivo.estado).toBe(400);
    expect(auditoria).toEqual([
      { accion: 'anular', recurso: 'parcelas.cuotas-de-renta' },
      { accion: 'devolver', recurso: 'parcelas.cuotas-de-renta' },
    ]);
  });

  it('desmarcar una cuota pendiente se rechaza', async () => {
    const contrato = await registrar(FUTURO);
    const respuesta = await cuenta.propietario.post(`${RENTAS}/${contrato.cuotas[0]!.id}/desmarcar`);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('cuota_no_documentada');
  });

  it('una cuota que no existe es 404', async () => {
    const respuesta = await cuenta.propietario.post(`${RENTAS}/${crypto.randomUUID()}/marcar`, {});

    expect(respuesta.estado).toBe(404);
  });
});

describe('la lista de rentas', () => {
  it('filtra por contrato y por estado y ordena por vencimiento', async () => {
    const contrato = await registrar(FUTURO);
    await cuenta.propietario.post(`${RENTAS}/${contrato.cuotas[0]!.id}/marcar`, {});
    const pendientes = await cuenta.propietario.get(`${RENTAS}?contratoId=${contrato.id}&estado=pendiente`);
    const todas = await cuenta.propietario.get(`${RENTAS}?contratoId=${contrato.id}`);
    const vencen = await cuenta.propietario.get(`${RENTAS}?contratoId=${contrato.id}&venceAntesDe=2090-02-28`);

    expect(pendientes.cuerpo).toHaveLength(11);
    expect(todas.cuerpo.map(({ numero }: Cuota) => numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(vencen.cuerpo).toHaveLength(2);
    expect(todas.cuerpo[0]).toMatchObject({
      contratoNumero: expect.any(Number),
      contraparte: 'Arrendador de Rentas',
      lado: 'recibido',
      formaDeRenta: 'dinero',
      moneda: 'GTQ',
    });
  });
});

describe('contratos con cuotas', () => {
  it('con una cuota documentada no se anula ni se elimina; con cuotas vencidas no se elimina', async () => {
    const documentado = await registrar(FUTURO);
    await cuenta.propietario.post(`${RENTAS}/${documentado.cuotas[0]!.id}/marcar`, {});
    const vencido = await registrar();

    const anular = await cuenta.propietario.post(`${RUTA}/${documentado.id}/anular`, { motivo: 'Error' });
    const eliminar = await cuenta.propietario.delete(`${RUTA}/${documentado.id}`);
    const eliminarVencido = await cuenta.propietario.delete(`${RUTA}/${vencido.id}`);

    expect(anular.estado).toBe(422);
    expect(anular.cuerpo.error.codigo).toBe('contrato_con_cuotas_documentadas');
    expect(eliminar.cuerpo.error.codigo).toBe('contrato_con_cuotas_documentadas');
    expect(eliminarVencido.cuerpo.error.codigo).toBe('contrato_con_cuotas_vencidas');
  });

  it('eliminar uno sin historia se lleva sus cuotas y el rastro guarda el contrato con ellas', async () => {
    const contrato = await registrar(FUTURO);
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${contrato.id}`);
    const restantes = await comoPropietario<{ n: string }>(
      'select count(*) as n from parcelas.cuotas_de_renta where contrato_id = $1',
      [contrato.id],
    );
    const [rastro] = await comoPropietario<{ anterior: { cuotas: unknown[] } }>(
      "select anterior from core.auditoria where recurso = 'parcelas.contratos' and registro_id = $1",
      [contrato.id],
    );

    expect(eliminado.estado).toBe(204);
    expect(restantes[0]!.n).toBe('0');
    expect(rastro!.anterior.cuotas).toHaveLength(12);
  });

  it('terminar omite las pendientes que empiezan después y anular las omite todas', async () => {
    const terminado = await registrar(FUTURO);
    await cuenta.propietario.post(`${RUTA}/${terminado.id}/terminar`, { fecha: '2090-06-30', motivo: 'Venta' });
    const anulado = await registrar(FUTURO);
    await cuenta.propietario.post(`${RUTA}/${anulado.id}/anular`, { motivo: 'Error' });

    const delTerminado = (await cuenta.propietario.get(`${RENTAS}?contratoId=${terminado.id}`)).cuerpo as Cuota[];
    const delAnulado = (await cuenta.propietario.get(`${RENTAS}?contratoId=${anulado.id}`)).cuerpo as Cuota[];

    expect(delTerminado.filter(({ estado }) => estado === 'omitida')).toHaveLength(6);
    expect(delAnulado.every(({ estado }) => estado === 'omitida')).toBe(true);
  });

  it('un contrato indefinido se calendariza 24 meses adelante', async () => {
    const contrato = await registrar({ fechaDeInicio: '2090-01-01', fechaDeFin: null });

    expect(contrato.cuotas.length).toBeGreaterThanOrEqual(24);
    expect(contrato.cuotas[0]!.vencimiento).toBe('2090-01-05');
  });
});
