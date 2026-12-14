/**
 * Dividir un ciclo (CU-6d): el costo pasa rubro por rubro en proporción a los m², el área del origen baja, el ciclo
 * nuevo nace en curso, la anulación lo devuelve todo, la auditoría y los permisos de costos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';

const RUTA = '/api/cultivos/divisiones';
const FECHA_DEL_COSTO = '2026-03-10';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let rubroB = '';
let contador = 0;

const propietario = () => propietarioDe(e);
const centavos = (texto: string) => Math.round(Number(texto) * 100);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'divisiones');
  const rubro = await propietario().post('/api/cultivos/rubros', { nombre: 'Abonos', orden: 2, activo: true });
  expect(rubro.estado).toBe(201);
  rubroB = rubro.cuerpo.id as string;
});

/** Una factura de Q1,000.00 de costo asignada al ciclo, en el rubro dado, por el monto dado. */
async function asignarAlCiclo(
  cicloId: string,
  monto: string,
  { rubroId = e.rubroId, fecha = FECHA_DEL_COSTO } = {},
): Promise<void> {
  const { lineaId } = await registrarFactura(e, { fechaEmision: fecha, fechaRecepcion: fecha });
  const cuerpo = cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, monto, cicloId, rubroId });
  const creada = await propietario().post(RUTA_DE_ASIGNACIONES, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
}

/** Una localidad nueva con un ciclo de 4,000 m², en curso, con Q100.00 de un rubro y Q50.00 de otro. */
async function fincaNueva(montos = { a: '100', b: '50' }) {
  contador += 1;
  const localidadId = await crearLocalidadDePrueba(propietario(), `DIV-${contador}`);
  const escenario = { ...e.siembras, localidadId };
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `DV-${contador}`, uso: 'cultivo_anual' });
  const ciclo = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, {
      codigo: `DIV-C${contador}`,
      fechaDeSiembraPlaneada: '2026-02-01',
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
    }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  const cicloId = ciclo.cuerpo.id as string;
  await asignarAlCiclo(cicloId, montos.a);
  await asignarAlCiclo(cicloId, montos.b, { rubroId: rubroB });
  return { localidadId, parcelaId, cicloId };
}

const cuerpoDeDivision = (parcelaId: string, cambios: Record<string, unknown> = {}) => ({
  fecha: '2026-07-01',
  codigo: `DIV-N${(contador += 1)}`,
  nombre: 'Milpa para silo',
  parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
  ...cambios,
});

const dividir = (cicloId: string, cuerpo: Record<string, unknown>, cliente = propietario()) =>
  cliente.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, cuerpo);

const costoReal = async (cicloId: string) =>
  centavos((await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal);

describe('dividir un ciclo', () => {
  it('pasa el costo de cada rubro en proporción a los m², baja el área del origen y abre el ciclo nuevo en curso', async () => {
    const { parcelaId, cicloId } = await fincaNueva();

    const respuesta = await dividir(cicloId, cuerpoDeDivision(parcelaId));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const division = respuesta.cuerpo;
    expect(division).toMatchObject({
      estado: 'vigente',
      monto: '37.50',
      areaTrasladadaM2: '1000.00',
      areaDelOrigenM2: '4000.00',
      cicloDeOrigenId: cicloId,
    });
    expect(division.renglones.map((r: { monto: string }) => r.monto).sort()).toEqual(['12.50', '25.00']);
    const origen = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    expect(origen.parcelas[0].areaSembradaM2).toBe('3000.00');
    const nuevo = (await propietario().get(`${RUTA_DE_CICLOS}/${division.cicloNuevoId}`)).cuerpo;
    expect(nuevo).toMatchObject({ estado: 'en_curso', divididoDeCicloId: cicloId, localidadId: origen.localidadId });
    expect(nuevo.parcelas[0].areaSembradaM2).toBe('1000.00');
    expect(await costoReal(cicloId)).toBe(11_250);
    expect(await costoReal(division.cicloNuevoId)).toBe(3_750);
    expect((await auditoriaDe(division.id)).map((fila) => fila.accion)).toEqual(['dividir']);
  });

  it('con la bandera copia al ciclo nuevo la parte proporcional del presupuesto de los meses que faltan, en una sola solicitud', async () => {
    const { parcelaId, cicloId } = await fincaNueva();
    const renglon = (mes: string) => ({ rubroId: e.rubroId, concepto: 'Abono', mes, monto: '100.00' });
    for (const mes of ['2026-06-01', '2026-07-01', '2026-09-01'])
      expect((await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`, renglon(mes))).estado).toBe(201);

    const respuesta = await dividir(cicloId, cuerpoDeDivision(parcelaId, { copiarPresupuesto: true }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const nuevo = (await propietario().get(`${RUTA_DE_CICLOS}/${respuesta.cuerpo.cicloNuevoId}/presupuesto`)).cuerpo;
    expect(nuevo.map((r: { mes: string; monto: string }) => [r.mes, r.monto])).toEqual([
      ['2026-07-01', '25.00'],
      ['2026-09-01', '25.00'],
    ]);
    const origen = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`)).cuerpo;
    expect(origen).toHaveLength(3);
  });

  it('un tercio del área: los renglones suman exactamente el traslado del total, sin perder centavos', async () => {
    const { parcelaId, cicloId } = await fincaNueva({ a: '100.01', b: '50.02' });
    const antes = await costoReal(cicloId);

    const respuesta = await dividir(
      cicloId,
      cuerpoDeDivision(parcelaId, { parcelas: [{ parcelaId, cantidad: '1333.33', unidad: 'm2' }] }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const suma = respuesta.cuerpo.renglones.reduce(
      (total: number, r: { monto: string }) => total + centavos(r.monto),
      0,
    );
    expect(suma).toBe(centavos(respuesta.cuerpo.monto));
    expect((await costoReal(cicloId)) + (await costoReal(respuesta.cuerpo.cicloNuevoId))).toBe(antes);
  });

  it('rechaza pasar toda el área, una fecha anterior al último costo y un código repetido', async () => {
    const { parcelaId, cicloId } = await fincaNueva();

    const todo = await dividir(
      cicloId,
      cuerpoDeDivision(parcelaId, { parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }] }),
    );
    const anterior = await dividir(cicloId, cuerpoDeDivision(parcelaId, { fecha: '2026-03-01' }));
    const primera = await dividir(cicloId, cuerpoDeDivision(parcelaId, { codigo: 'DIV-REPETIDO' }));
    const repetido = await dividir(cicloId, cuerpoDeDivision(parcelaId, { codigo: 'DIV-REPETIDO' }));

    expect(todo.cuerpo.error.codigo).toBe('division_invalida');
    expect(anterior.estado).toBe(422);
    expect(anterior.cuerpo.error.codigo).toBe('division_anterior_al_costo');
    expect(primera.estado).toBe(201);
    expect(repetido.estado).toBe(409);
    expect(await costoReal(cicloId)).toBe(15_000 - centavos(primera.cuerpo.monto));
  });

  it('un ciclo que ya es el nuevo de otra división también se puede dividir, y lo que pasó queda en sus manos', async () => {
    const { parcelaId, cicloId } = await fincaNueva();
    const primera = await dividir(cicloId, cuerpoDeDivision(parcelaId));

    const segunda = await dividir(
      primera.cuerpo.cicloNuevoId,
      cuerpoDeDivision(parcelaId, { parcelas: [{ parcelaId, cantidad: '400', unidad: 'm2' }] }),
    );

    expect(segunda.estado, JSON.stringify(segunda.cuerpo)).toBe(201);
    expect(segunda.cuerpo.monto).toBe('15.00');
    expect(await costoReal(cicloId)).toBe(11_250);
    expect(await costoReal(primera.cuerpo.cicloNuevoId)).toBe(2_250);
  });
});

describe('anular la división', () => {
  it('devuelve el costo y el área, anula el ciclo nuevo y deja la auditoría', async () => {
    const { parcelaId, cicloId } = await fincaNueva();
    const creada = await dividir(cicloId, cuerpoDeDivision(parcelaId));
    const division = creada.cuerpo;

    const anulada = await propietario().post(`${RUTA}/${division.id}/anular`, { motivo: 'Me equivoqué de parcela' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Me equivoqué de parcela' });
    expect(await costoReal(cicloId)).toBe(15_000);
    expect(await costoReal(division.cicloNuevoId)).toBe(0);
    const origen = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    expect(origen.parcelas[0].areaSembradaM2).toBe('4000.00');
    expect((await propietario().get(`${RUTA_DE_CICLOS}/${division.cicloNuevoId}`)).cuerpo.estado).toBe('anulado');
    expect((await auditoriaDe(division.id)).map((fila) => fila.accion)).toEqual(['dividir', 'anular']);
    expect((await auditoriaDe(division.cicloNuevoId)).map((fila) => fila.accion)).toContain('anular');
  });

  it('no se anula dos veces ni si el ciclo nuevo ya tiene costos propios', async () => {
    const { parcelaId, cicloId } = await fincaNueva();
    const division = (await dividir(cicloId, cuerpoDeDivision(parcelaId))).cuerpo;
    await asignarAlCiclo(division.cicloNuevoId, '10', { fecha: '2026-07-05' });

    const conMovimientos = await propietario().post(`${RUTA}/${division.id}/anular`, { motivo: 'x' });

    expect(conMovimientos.estado).toBe(422);
    expect(conMovimientos.cuerpo.error.codigo).toBe('division_con_movimientos');
    const otra = await fincaNueva();
    const limpia = (await dividir(otra.cicloId, cuerpoDeDivision(otra.parcelaId))).cuerpo;
    await propietario().post(`${RUTA}/${limpia.id}/anular`, { motivo: 'x' });
    const repetida = await propietario().post(`${RUTA}/${limpia.id}/anular`, { motivo: 'x' });
    expect(repetida.cuerpo.error.codigo).toBe('division_ya_anulada');
  });

  it('lista y consulta las divisiones de un ciclo, vigentes o no', async () => {
    const { parcelaId, cicloId } = await fincaNueva();
    const division = (await dividir(cicloId, cuerpoDeDivision(parcelaId))).cuerpo;

    const lista = await propietario().get(`${RUTA}?cicloId=${cicloId}`);
    const una = await propietario().get(`${RUTA}/${division.id}`);

    expect(lista.cuerpo.map((d: { id: string }) => d.id)).toEqual([division.id]);
    expect(una.cuerpo).toMatchObject({ id: division.id, cicloNuevoId: division.cicloNuevoId });
    expect((await propietario().get(`${RUTA}/${crypto.randomUUID()}`)).estado).toBe(404);
  });
});

describe('permisos y alcance', () => {
  let sinCostos: ClienteApi;
  let sinPermiso: ClienteApi;
  let deUnaLocalidad: ClienteApi;
  const dividirYVer = ['cultivos.ciclos.ver', 'cultivos.ciclos.dividir'];

  beforeAll(async () => {
    const cuenta = e.siembras.cuenta;
    const nuevo = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Division', permisos });
    sinCostos = await nuevo('Sincostos', dividirYVer);
    sinPermiso = await nuevo('Sinpermiso', ['cultivos.ciclos.ver', 'cultivos.costos.ver']);
    deUnaLocalidad = await nuevo('Unalocalidad', [...dividirYVer, 'cultivos.costos.ver']);
  });

  it('sin cultivos.costos.ver dividir, anular y ver son 403', async () => {
    const { parcelaId, cicloId } = await fincaNueva();
    const division = (await dividir(cicloId, cuerpoDeDivision(parcelaId))).cuerpo;

    const respuestas = await Promise.all([
      sinCostos.get(RUTA),
      sinCostos.get(`${RUTA}/${division.id}`),
      dividir(cicloId, cuerpoDeDivision(parcelaId), sinCostos),
      sinCostos.post(`${RUTA}/${division.id}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403]);
    expect(respuestas.map((r) => r.cuerpo.error.codigo)).toEqual(Array(4).fill('sin_permiso_de_costos'));
  });

  it('sin cultivos.ciclos.dividir dividir y anular son 403', async () => {
    const respuestas = await Promise.all([
      dividir(crypto.randomUUID(), cuerpoDeDivision(crypto.randomUUID()), sinPermiso),
      sinPermiso.post(`${RUTA}/${crypto.randomUUID()}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403]);
    expect(respuestas.map((r) => r.cuerpo.error.codigo)).toEqual(['sin_permiso', 'sin_permiso']);
  });

  it('un usuario de una sola localidad divide ahí, y no ve ni divide lo de otra localidad', async () => {
    const mia = await fincaNueva();
    const ajena = await fincaNueva();
    const usuarioId = (await deUnaLocalidad.get('/api/sesion')).cuerpo.usuario.id as string;
    const acceso = await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [mia.localidadId],
    });
    expect(acceso.estado).toBe(200);
    const deLaAjena = (await dividir(ajena.cicloId, cuerpoDeDivision(ajena.parcelaId))).cuerpo;

    const propia = await dividir(mia.cicloId, cuerpoDeDivision(mia.parcelaId), deUnaLocalidad);
    const intento = await dividir(ajena.cicloId, cuerpoDeDivision(ajena.parcelaId), deUnaLocalidad);
    const lista = await deUnaLocalidad.get(RUTA);
    const anularLaAjena = await deUnaLocalidad.post(`${RUTA}/${deLaAjena.id}/anular`, { motivo: 'x' });

    expect(propia.estado, JSON.stringify(propia.cuerpo)).toBe(201);
    expect(propia.cuerpo.monto).toBe('37.50');
    expect(await costoReal(propia.cuerpo.cicloNuevoId)).toBe(3_750);
    expect(intento.estado).toBe(404);
    expect(lista.cuerpo.map((d: { id: string }) => d.id)).toEqual([propia.cuerpo.id]);
    expect(anularLaAjena.estado).toBe(404);
    const anulada = await deUnaLocalidad.post(`${RUTA}/${propia.cuerpo.id}/anular`, { motivo: 'prueba' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await costoReal(mia.cicloId)).toBe(15_000);
  });
});
