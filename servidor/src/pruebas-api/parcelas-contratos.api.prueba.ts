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

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; contraparteId: string; parcelaIds: string[] };
let parcelas: { localidadId: string; tipoId: string };
let contador = 0;

/** Una parcela nueva de la localidad de las pruebas, para que cada prueba tenga las suyas. */
const nuevaParcela = async () => {
  contador += 1;
  return crearParcelaDePrueba(cuenta.propietario, parcelas, `CT-${contador}`);
};

const registrar = async (cambios: Record<string, unknown> = {}) => {
  const parcelaIds = [await nuevaParcela()];
  return cuenta.propietario.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds }, cambios));
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con contratos',
    usuario: 'propietariocontratos',
    modulos: ['terceros', 'parcelas'],
  });
  parcelas = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'CT-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
  base = {
    localidadId: parcelas.localidadId,
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de Prueba, S. A.'),
    parcelaIds: [],
  };
});

describe('registrar y ver contratos', () => {
  it('registra con número, el nombre de la contraparte, sus parcelas y las notas fijas', async () => {
    const respuesta = await registrar();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      estado: 'vigente',
      clase: 'arrendamiento',
      lado: 'recibido',
      contraparte: 'Arrendador de Prueba, S. A.',
      montoPorPeriodo: '1500.00',
      moneda: 'GTQ',
      debeInscribirse: false,
    });
    expect(respuesta.cuerpo.numero).toBeGreaterThan(0);
    expect(respuesta.cuerpo.parcelas).toHaveLength(1);
    expect(respuesta.cuerpo.notas[0]).toContain('Parcelas no calcula impuestos');
  });

  it('numera de uno en uno y la lista y la ficha lo devuelven', async () => {
    const primero = await registrar();
    const segundo = await registrar();
    const lista = await cuenta.propietario.get(`${RUTA}?lado=recibido`);
    const ficha = await cuenta.propietario.get(`${RUTA}/${segundo.cuerpo.id}`);

    expect(segundo.cuerpo.numero).toBe(primero.cuerpo.numero + 1);
    expect(lista.cuerpo.map(({ id }: { id: string }) => id)).toContain(primero.cuerpo.id);
    expect(ficha.cuerpo.notas.length).toBeGreaterThan(0);
  });

  it('un arrendamiento de más de tres años avisa que debe inscribirse, sin bloquear', async () => {
    const respuesta = await registrar({ fechaDeFin: '2029-01-01' });

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo.debeInscribirse).toBe(true);
    expect(respuesta.cuerpo.avisos.join(' ')).toContain('escritura pública');
  });

  it('rechaza una contraparte que no existe, parcelas de otra localidad y rentas incoherentes', async () => {
    const sinTercero = await registrar({ contraparteId: crypto.randomUUID() });
    const otraLocalidad = await cuenta.propietario.post(
      RUTA,
      cuerpoDeContrato({
        ...base,
        localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'CT-2'),
        parcelaIds: [await nuevaParcela()],
      }),
    );
    const comodatoConRenta = await registrar({ clase: 'comodato' });

    expect(sinTercero.estado).toBe(400);
    expect(sinTercero.cuerpo.error.codigo).toBe('contraparte_de_otra_cuenta');
    expect(otraLocalidad.cuerpo.error.codigo).toBe('parcela_de_otra_localidad');
    expect(comodatoConRenta.cuerpo.error.codigo).toBe('renta_incoherente_con_la_clase');
  });

  it('el uso cedido de un contrato no se cierra ni se elimina a mano', async () => {
    const parcelaId = await nuevaParcela();
    await cuenta.propietario.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds: [parcelaId] }, { lado: 'otorgado' }));
    const usoId = (await cuenta.propietario.get(`/api/parcelas/parcelas/${parcelaId}`)).cuerpo.usos[0].id as string;

    const cerrar = await cuenta.propietario.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-03-31' });
    const eliminar = await cuenta.propietario.delete(`/api/parcelas/usos/${usoId}`);

    expect([cerrar.estado, eliminar.estado]).toEqual([422, 422]);
    expect(cerrar.cuerpo.error.codigo).toBe('uso_de_un_contrato');
  });

  it('si la parcela ya tiene uso desde el inicio, el mensaje dice cómo salir: apagar el interruptor', async () => {
    const parcelaId = await nuevaParcela();
    const contrato = cuerpoDeContrato({ ...base, parcelaIds: [parcelaId] }, { lado: 'otorgado' });
    await cuenta.propietario.post(RUTA, contrato);

    const choca = await cuenta.propietario.post(RUTA, contrato);
    const sinInterruptor = await cuenta.propietario.post(RUTA, { ...contrato, abrirUsoCedido: false });

    expect(choca.cuerpo.error.codigo).toBe('usos_traslapados');
    expect(choca.cuerpo.error.mensaje).toContain('Apague «Marcar las parcelas como cedidas a terceros»');
    expect(sinInterruptor.estado).toBe(201);
  });

  it('un contrato otorgado abre el uso cedido de su parcela y terminarlo lo cierra', async () => {
    const parcelaId = await nuevaParcela();
    const creado = await cuenta.propietario.post(
      RUTA,
      cuerpoDeContrato({ ...base, parcelaIds: [parcelaId] }, { lado: 'otorgado' }),
    );
    const ficha = await cuenta.propietario.get(`/api/parcelas/parcelas/${parcelaId}`);
    await cuenta.propietario.post(`${RUTA}/${creado.cuerpo.id}/terminar`, {
      fecha: '2026-06-30',
      motivo: 'Fin anticipado',
    });
    const despues = await cuenta.propietario.get(`/api/parcelas/parcelas/${parcelaId}`);

    expect(ficha.cuerpo.usos[0]).toMatchObject({ uso: 'cedida_a_terceros', hasta: null, contratoId: creado.cuerpo.id });
    expect(despues.cuerpo.usos[0]).toMatchObject({ uso: 'cedida_a_terceros', hasta: '2026-06-30' });
  });
});

describe('editar, terminar, anular y eliminar', () => {
  it('edita las condiciones y no deja cambiar la clase', async () => {
    const creado = await registrar();
    const parcelaIds = creado.cuerpo.parcelas.map(({ parcelaId }: { parcelaId: string }) => parcelaId);
    const editado = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      cuerpoDeContrato({ ...base, parcelaIds }, { montoPorPeriodo: '1750.25' }),
    );
    const otraClase = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      cuerpoDeContrato({ ...base, parcelaIds }, { clase: 'aparceria' }),
    );

    expect(editado.cuerpo.montoPorPeriodo).toBe('1750.25');
    expect(otraClase.estado).toBe(422);
    expect(otraClase.cuerpo.error.codigo).toBe('contrato_cambio_de_localidad_o_clase');
  });

  it('termina con su motivo y ya no se edita ni se termina otra vez', async () => {
    const creado = await registrar();
    const parcelaIds = creado.cuerpo.parcelas.map(({ parcelaId }: { parcelaId: string }) => parcelaId);
    const terminado = await cuenta.propietario.post(`${RUTA}/${creado.cuerpo.id}/terminar`, {
      fecha: '2026-05-31',
      motivo: 'Venta de la finca',
    });
    const otraVez = await cuenta.propietario.post(`${RUTA}/${creado.cuerpo.id}/terminar`, {
      fecha: '2026-06-30',
      motivo: 'x',
    });
    const editar = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      cuerpoDeContrato({ ...base, parcelaIds }),
    );

    expect(terminado.cuerpo).toMatchObject({ estado: 'terminado', fechaDeTerminacion: '2026-05-31' });
    expect([otraVez.estado, editar.estado]).toEqual([422, 422]);
    expect(otraVez.cuerpo.error.codigo).toBe('contrato_no_vigente');
  });

  it('anula con su motivo y deja el rastro en la auditoría', async () => {
    const creado = await registrar();
    const anulado = await cuenta.propietario.post(`${RUTA}/${creado.cuerpo.id}/anular`, {
      motivo: 'Registrado por error',
    });
    const auditoria = await comoPropietario<{ accion: string }>(
      "select accion from core.auditoria where recurso = 'parcelas.contratos' and registro_id = $1",
      [creado.cuerpo.id],
    );

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Registrado por error' });
    expect(auditoria.map(({ accion }) => accion)).toEqual(['anular']);
  });

  it('elimina uno vigente; uno terminado se conserva; la parcela con contratos no se elimina', async () => {
    const creado = await registrar({ fechaDeInicio: '2090-01-01', fechaDeFin: '2090-12-31' });
    const terminado = await registrar();
    await cuenta.propietario.post(`${RUTA}/${terminado.cuerpo.id}/terminar`, { fecha: '2026-05-31', motivo: 'Venta' });
    const parcelaId = terminado.cuerpo.parcelas[0].parcelaId as string;

    const eliminado = await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`);
    const conservado = await cuenta.propietario.delete(`${RUTA}/${terminado.cuerpo.id}`);
    const parcela = await cuenta.propietario.delete(`/api/parcelas/parcelas/${parcelaId}`);

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
    expect(conservado.estado).toBe(422);
    expect(parcela.estado).toBe(422);
    expect(parcela.cuerpo.error.codigo).toBe('parcela_con_registros');
  });
});
