/**
 * Las salvaguardas de una división vigente (CU-6d, §22.3): la fecha de la división, el ciclo nuevo sin movimientos de
 * antes de ella y el origen sin rubros negativos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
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
import { VARIABLE_DE_POLITICA, fijarPoliticaDeCostoTardio } from './soporte/escenario-de-costo-tardio.js';

const FECHA_DEL_COSTO = '2026-03-10';
const FECHA_DE_LA_DIVISION = '2026-07-01';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let contador = 0;

const propietario = () => propietarioDe(e);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'divguardas');
});

/** Asigna Q`monto` a un ciclo con la fecha del documento dada; devuelve la respuesta. */
async function asignar(cicloId: string, monto: string, fecha = FECHA_DEL_COSTO) {
  const { lineaId } = await registrarFactura(e, { fechaEmision: fecha, fechaRecepcion: fecha });
  const cuerpo = cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, monto, cicloId });
  return propietario().post(RUTA_DE_ASIGNACIONES, cuerpo);
}

/** Un ciclo de 4,000 m², sin costos. */
async function cicloSinCosto() {
  contador += 1;
  const localidadId = await crearLocalidadDePrueba(propietario(), `DVG-${contador}`);
  const escenario = { ...e.siembras, localidadId };
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `DG-${contador}`, uso: 'cultivo_anual' });
  const ciclo = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, {
      codigo: `DVG-C${contador}`,
      fechaDeSiembraPlaneada: '2026-02-01',
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
    }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  return { localidadId, parcelaId, cicloId: ciclo.cuerpo.id as string };
}

/** Un ciclo de 4,000 m², en curso, con Q100.00 asignados, y su división de 1,000 m² (se queda con Q75.00). */
async function cicloDividido() {
  const { localidadId, parcelaId, cicloId } = await cicloSinCosto();
  const asignacion = await asignar(cicloId, '100');
  expect(asignacion.estado, JSON.stringify(asignacion.cuerpo)).toBe(201);
  return { localidadId, parcelaId, cicloId, asignacionId: asignacion.cuerpo.id as string };
}

const cuerpoDeDivision = (parcelaId: string, cambios: Record<string, unknown> = {}) => ({
  fecha: FECHA_DE_LA_DIVISION,
  codigo: `DVG-N${(contador += 1)}`,
  nombre: 'Milpa para silo',
  parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
  ...cambios,
});

const dividir = (cicloId: string, cuerpo: Record<string, unknown>) =>
  propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, cuerpo);

describe('la fecha de la división', () => {
  it('no puede ser futura ni anterior a la siembra del origen', async () => {
    const { parcelaId, cicloId } = await cicloDividido();

    const futura = await dividir(cicloId, cuerpoDeDivision(parcelaId, { fecha: '2099-01-01' }));
    const anterior = await dividir(cicloId, cuerpoDeDivision(parcelaId, { fecha: '2026-01-15' }));

    expect(futura.estado).toBe(400);
    expect(futura.cuerpo.error.codigo).toBe('division_invalida');
    expect(anterior.estado).toBe(400);
    expect(anterior.cuerpo.error.codigo).toBe('division_invalida');
  });
});

describe('después de dividir', () => {
  it('el ciclo nuevo no acepta un costo con fecha anterior a su división', async () => {
    const { parcelaId, cicloId } = await cicloDividido();
    const division = (await dividir(cicloId, cuerpoDeDivision(parcelaId))).cuerpo;

    const antes = await asignar(division.cicloNuevoId, '10', FECHA_DEL_COSTO);
    const despues = await asignar(division.cicloNuevoId, '10', '2026-07-05');

    expect(antes.estado).toBe(422);
    expect(antes.cuerpo.error.codigo).toBe('movimiento_anterior_a_la_division');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
  });

  it('con «al_origen», el origen no queda con un rubro negativo si se anula lo que ya se trasladó en parte', async () => {
    await fijarPoliticaDeCostoTardio(entorno, e.siembras.cuenta.empresaId, 'al_origen');
    const { parcelaId, cicloId, asignacionId } = await cicloDividido();
    await dividir(cicloId, cuerpoDeDivision(parcelaId));

    const anulada = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${asignacionId}/anular`, { motivo: 'Error' });
    await entorno.soporte.delete(`/api/configuracion/${VARIABLE_DE_POLITICA}?nivel=empresa&motivo=Prueba`);

    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('rubro_del_origen_negativo');
    const costos = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    expect(costos.cuerpo.costoReal).toBe('75.00');
  });

  it('anulada la división, el origen vuelve a poder anular lo suyo', async () => {
    const { parcelaId, cicloId, asignacionId } = await cicloDividido();
    const division = (await dividir(cicloId, cuerpoDeDivision(parcelaId))).cuerpo;
    await propietario().post(`/api/cultivos/divisiones/${division.id}/anular`, { motivo: 'Me equivoqué' });

    const anulada = await propietario().post(`${RUTA_DE_ASIGNACIONES}/${asignacionId}/anular`, { motivo: 'Error' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });
});

describe('el reparto de la bolsa con una división vigente', () => {
  it('un mes anterior a la división se reparte solo en el origen; desde el mes de la división, en los dos', async () => {
    const { localidadId, parcelaId, cicloId } = await cicloDividido();
    const nuevoId = (await dividir(cicloId, cuerpoDeDivision(parcelaId))).cuerpo.cicloNuevoId as string;
    const { lineaId } = await registrarFactura(e, { fechaEmision: FECHA_DEL_COSTO, fechaRecepcion: FECHA_DEL_COSTO });
    const bolsa = cuerpoDeAsignacion(e, {
      origen: 'linea_de_compra',
      origenId: lineaId,
      monto: '100',
      cicloId: null,
      localidadId,
    });
    expect((await propietario().post(RUTA_DE_ASIGNACIONES, bolsa)).estado).toBe(201);
    const ciclosDe = async (mes: string) => {
      const ruta = `/api/cultivos/repartos/propuesta?localidadId=${localidadId}&mes=${mes}`;
      const { lineas } = (await propietario().get(ruta)).cuerpo;
      return (lineas as Array<{ cicloId: string }>).map((linea) => linea.cicloId).sort();
    };

    expect(await ciclosDe('2026-06-01')).toEqual([cicloId]);
    expect(await ciclosDe('2026-07-01')).toEqual([cicloId, nuevoId].sort());
  });
});

describe('la bolsa de un mes anterior a la división, con otro ciclo en la localidad', () => {
  it('el origen cuenta con el área de antes de dividir y el otro ciclo recibe lo que le toca', async () => {
    const { localidadId, parcelaId, cicloId } = await cicloDividido();
    const escenario = { ...e.siembras, localidadId };
    const otraParcelaId = await crearParcelaSembrable(escenario, { codigo: `DG-O${contador}`, uso: 'cultivo_anual' });
    const otro = await propietario().post(
      RUTA_DE_CICLOS,
      cuerpoDeCiclo(escenario, otraParcelaId, {
        codigo: `DVG-O${contador}`,
        fechaDeSiembraPlaneada: '2026-02-01',
        parcelas: [{ parcelaId: otraParcelaId, cantidad: '4000', unidad: 'm2' }],
      }),
    );
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(201);
    expect((await asignar(otro.cuerpo.id, '10')).estado).toBe(201);
    await dividir(cicloId, cuerpoDeDivision(parcelaId));
    const { lineaId } = await registrarFactura(e, { fechaEmision: FECHA_DEL_COSTO, fechaRecepcion: FECHA_DEL_COSTO });
    const bolsa = cuerpoDeAsignacion(e, {
      origen: 'linea_de_compra',
      origenId: lineaId,
      monto: '100',
      cicloId: null,
      localidadId,
    });
    expect((await propietario().post(RUTA_DE_ASIGNACIONES, bolsa)).estado).toBe(201);

    const ruta = `/api/cultivos/repartos/propuesta?localidadId=${localidadId}&mes=2026-06-01`;
    const lineas = (await propietario().get(ruta)).cuerpo.lineas as Array<{ cicloId: string; baseCalculada: string }>;
    const baseDe = (id: string) => lineas.find((linea) => linea.cicloId === id)?.baseCalculada;
    expect(lineas, JSON.stringify(lineas)).toHaveLength(2);
    expect(baseDe(cicloId)).toBe(baseDe(otro.cuerpo.id));
  });
});

describe('anular un ciclo que es parte de una división vigente', () => {
  it('se rechaza en el origen y en el nuevo aunque no tengan costos; anulada la división, el origen se anula', async () => {
    const { parcelaId, cicloId } = await cicloSinCosto();
    const sembrado = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/siembra`, { fecha: '2026-02-01' });
    expect(sembrado.estado, JSON.stringify(sembrado.cuerpo)).toBe(200);
    const creada = await dividir(cicloId, cuerpoDeDivision(parcelaId));
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const division = creada.cuerpo;
    const anular = (id: string) => propietario().post(`${RUTA_DE_CICLOS}/${id}/anular`, { motivo: 'Prueba' });

    const delOrigen = await anular(cicloId);
    const delNuevo = await anular(division.cicloNuevoId);

    expect(delOrigen.estado).toBe(422);
    expect(delOrigen.cuerpo.error.codigo).toBe('ciclo_en_division_vigente');
    expect(delNuevo.estado).toBe(422);
    expect(delNuevo.cuerpo.error.codigo).toBe('ciclo_en_division_vigente');
    await propietario().post(`/api/cultivos/divisiones/${division.id}/anular`, { motivo: 'Me equivoqué' });
    expect((await anular(cicloId)).estado).toBe(200);
  });
});
