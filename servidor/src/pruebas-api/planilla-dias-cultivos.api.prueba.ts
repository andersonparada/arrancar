import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import { anular, correccion, corregir, guardado } from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'diacultivos');
  await cultivos.jornalesDePlanilla(e.cuenta);
});

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

const enElLote = (personas: string[], lote = 0, cambios: Record<string, unknown> = {}) =>
  dias.tarjeta(e.deshije, personas, { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[lote]), ...cambios });

const cuerpo = (fecha: string, personas: string[], tarjetas: unknown[]) =>
  dias.cuerpoDelDia(e.escenario, {
    cuadrillaId: e.cuadrillaId,
    fecha,
    personas: personas.map((id) => dias.presente(id)),
    tarjetas,
  });

const vigentes = async (fecha: string) =>
  (await cultivos.laboresDeCultivos(e.cuenta.empresaId, fecha)).filter((l) => l.estado === 'vigente');

const pantallaDe = async (fecha: string) => {
  const consulta = `cuadrillaId=${e.cuadrillaId}&localidadId=${e.escenario.localidadId}&fecha=${fecha}`;
  return (await e.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`)).cuerpo;
};

/** Trae desde Cultivos un tipo de labor con el nombre de la labor de esa forma, para que quede enlazada. */
async function enlazarConCultivos(formaDeLaborId: string) {
  const { cuerpo: labores } = await e.cuenta.propietario.get('/api/planilla/labores');
  const { nombre } = labores.find((l: { formas: { id: string }[] }) => l.formas.some((f) => f.id === formaDeLaborId));
  const rubro = await e.cuenta.propietario.post('/api/cultivos/rubros', { nombre: 'Otra', orden: 3, activo: true });
  const tipo = await e.cuenta.propietario.post('/api/cultivos/tipos-de-labor', {
    nombre,
    rubroId: rubro.cuerpo.id,
    aplicaInsumos: false,
    esCosecha: false,
    esTransformacion: false,
    activo: true,
  });
  expect(tipo.estado, JSON.stringify(tipo.cuerpo)).toBe(201);
  const traidas = await e.cuenta.propietario.post('/api/planilla/labores/traer-de-cultivos', {});
  expect(traidas.cuerpo.enlazadas, JSON.stringify(traidas.cuerpo)).toBe(1);
}

const diasAnotados = (fecha: string) =>
  comoPropietario('select id from planilla.dias_de_cuadrilla where empresa_id = $1 and fecha = $2', [
    e.cuenta.empresaId,
    fecha,
  ]);

describe('El día de la cuadrilla con Cultivos', () => {
  it('la pantalla ofrece las siembras y dice qué labores se anotan en ellas', async () => {
    const consulta = `cuadrillaId=${e.cuadrillaId}&localidadId=${e.escenario.localidadId}&fecha=2026-05-11`;

    const { cuerpo: pantalla } = await e.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);

    expect(pantalla.siembras, JSON.stringify(pantalla)).toEqual([
      expect.objectContaining({ cicloId: e.cicloId, texto: 'Maíz de primera' }),
    ]);
    expect(pantalla.formas.find((f: { formaDeLaborId: string }) => f.formaDeLaborId === e.deshije).enSiembra).toBe(
      true,
    );
    expect(
      pantalla.formas.find((f: { formaDeLaborId: string }) => f.formaDeLaborId === e.formas.porDia),
    ).not.toHaveProperty('enSiembra');
  });

  it('la labor se anota una vez: nace en Cultivos sin dinero ni DPI, y el trabajo general no crea nada', async () => {
    const [uno, dos, tres] = e.gente as [string, string, string];
    const general = dias.tarjeta(e.formas.porDia, [tres], { orden: 2, dondeTexto: 'Bodega' });

    const respuesta = await e.cuenta.propietario.post(
      dias.RUTA_DE_DIAS,
      cuerpo('2026-05-11', [uno, dos, tres], [enElLote([uno, dos]), general]),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.labores).toEqual([{ numero: expect.any(String), lugar: 'Maíz de primera, L-1' }]);
    const [labor, ...otras] = await vigentes('2026-05-11');
    expect(otras).toEqual([]);
    expect(labor).toMatchObject({ origen_de_jornales: 'planilla', jornales: '2.00', tarifa: null });
    expect(labor).toMatchObject({ costo_de_jornales: '0.00', parcela_id: e.lotes[0] });
    const gente = await cultivos.genteDe(labor!.id!);
    expect(gente.map(({ dpi, monto }) => [dpi, monto])).toEqual([
      [null, '0.00'],
      [null, '0.00'],
    ]);
    const costos = await e.cuenta.propietario.get(`/api/cultivos/ciclos/${e.cicloId}/costos`);
    expect(costos.cuerpo.filas).toEqual([]);
    const vista = await e.cuenta.propietario.get(`/api/cultivos/labores/${labor!.id}`);
    expect(vista.cuerpo).toMatchObject({ costoDeJornales: null, cargaLaboral: null, origenDeJornales: 'planilla' });
  });

  it('cambiar solo la gente conserva la labor; cambiar de lote anula y anota otra; anular el día la retira', async () => {
    const [uno, dos] = e.gente as [string, string];
    const envio = cuerpo('2026-05-12', [uno, dos], [enElLote([uno, dos])]);
    const { diaId } = await guardado(e.cuenta.propietario, envio);
    const [primera] = await vigentes('2026-05-12');

    const sinDos = { personas: [dias.presente(uno)], tarjetas: [enElLote([uno])], motivo: 'El segundo no vino' };
    const porGente = await corregir(e.cuenta.propietario, diaId, correccion(envio, sinDos));

    expect(porGente.estado, JSON.stringify(porGente.cuerpo)).toBe(200);
    expect(await vigentes('2026-05-12')).toEqual([expect.objectContaining({ id: primera!.id, jornales: '1.00' })]);
    expect((await cultivos.genteDe(primera!.id!)).filter((g) => g.vigente)).toHaveLength(1);

    const alOtro = { personas: [dias.presente(uno)], tarjetas: [enElLote([uno], 1)], motivo: 'Era el otro lote' };
    const porLote = await corregir(e.cuenta.propietario, diaId, correccion(envio, { ...alOtro, version: 2 }));

    expect(porLote.estado, JSON.stringify(porLote.cuerpo)).toBe(200);
    expect(porLote.cuerpo.labores).toEqual([{ numero: expect.any(String), lugar: 'Maíz de primera, L-2' }]);
    const [segunda, ...otras] = await vigentes('2026-05-12');
    expect([segunda!.id === primera!.id, otras.length, segunda!.parcela_id]).toEqual([false, 0, e.lotes[1]]);

    expect((await anular(e.cuenta.propietario, diaId)).estado).toBe(200);
    expect(await vigentes('2026-05-12')).toEqual([]);
  });

  it('las aplicaciones siguen a la labor que la reemplaza, y al anular se avisa que hay que revisarlas', async () => {
    const [uno] = e.gente as [string];
    const envio = cuerpo('2026-05-19', [uno], [enElLote([uno])]);
    const { diaId } = await guardado(e.cuenta.propietario, envio);
    const [primera] = await vigentes('2026-05-19');
    const aplicacionId = await cultivos.aplicarConLaLabor(e, { laborId: primera!.id!, fecha: '2026-05-19' });

    const alOtro = { tarjetas: [enElLote([uno], 1)], motivo: 'Era el otro lote' };
    const { cuerpo: corregido } = await corregir(e.cuenta.propietario, diaId, correccion(envio, alOtro));
    const [segunda] = await vigentes('2026-05-19');

    expect(await cultivos.laborDeLaAplicacion(aplicacionId), JSON.stringify(corregido)).toBe(segunda!.id);
    expect(segunda!.id).not.toBe(primera!.id);

    const anulado = await anular(e.cuenta.propietario, diaId);
    expect(anulado.cuerpo.avisos).toEqual([expect.objectContaining({ codigo: 'aplicaciones_por_revisar' })]);
  });

  it('lo que Cultivos no admite no deja nada guardado en Planilla', async () => {
    const [uno] = e.gente as [string];
    const casos = [
      { fecha: '2026-04-30', tarjeta: enElLote([uno]), codigo: 'siembra_se_anota_en_cultivos' },
      { fecha: '2026-05-13', tarjeta: enElLote([uno], 0, { lugar: { cicloId: e.cicloId } }), codigo: 'falta_el_lugar' },
      {
        fecha: '2026-05-13',
        tarjeta: enElLote([uno], 0, { formaDeLaborId: e.formas.porDia }),
        codigo: 'labor_sin_enlace_con_cultivos',
      },
    ];

    for (const { fecha, tarjeta, codigo } of casos) {
      const respuesta = await e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo(fecha, [uno], [tarjeta]));
      expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(codigo);
      expect(await diasAnotados(fecha)).toEqual([]);
    }
  });

  it('en Cultivos ya no se anotan jornales, ni se anula desde allí lo del día, ni sale como sin IGSS', async () => {
    const [uno] = e.gente as [string];
    await guardado(e.cuenta.propietario, cuerpo('2026-05-14', [uno], [enElLote([uno])]));
    const [labor] = await vigentes('2026-05-14');

    const aMano = await e.cuenta.propietario.post('/api/cultivos/labores', {
      cicloId: e.cicloId,
      fecha: '2026-05-14',
      tipoDeLaborId: e.tipoId,
      jornales: '1',
    });
    const anulada = await e.cuenta.propietario.post(`/api/cultivos/labores/${labor!.id}/anular`, {
      motivo: 'No debe dejar',
    });

    expect(aMano.cuerpo.error?.codigo, JSON.stringify(aMano.cuerpo)).toBe('jornales_se_anotan_en_el_dia');
    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('labor_del_dia_de_cuadrilla');
    const periodo = 'desde=2026-05-14&hasta=2026-05-14';
    const reporte = await e.cuenta.propietario.get(`/api/cultivos/reportes/jornales?${periodo}`);
    expect(reporte.cuerpo.filas, JSON.stringify(reporte.cuerpo)).toEqual([
      expect.objectContaining({ pago: 'Lo paga Planilla', jornales: '1.00', costo: null }),
    ]);
    const sinIgss = await e.cuenta.propietario.get(`/api/cultivos/reportes/jornales-sin-igss?${periodo}`);
    expect(sinIgss.cuerpo.filas).toEqual([]);
  });

  it('el «Trabajo general» que se escogió se propone como general, sin volver a preguntar', async () => {
    const [uno, dos] = e.gente as [string, string];
    const general = dias.tarjeta(e.deshije, [dos], { orden: 2, general: true });
    await guardado(e.cuenta.propietario, cuerpo('2026-05-20', [uno, dos], [enElLote([uno]), general]));

    const pantalla = await pantallaDe('2026-05-21');

    expect(pantalla.tarjetas).toEqual([
      expect.objectContaining({ lugar: expect.any(Object) }),
      expect.objectContaining({ general: true }),
    ]);
  });

  it('lo anotado sin estar la labor enlazada no se da por general; al escogerlo al corregir, sí', async () => {
    const [uno] = e.gente as [string];
    const sinEnlace = dias.tarjeta(e.formas.porDia, [uno]);
    const envio = cuerpo('2026-05-22', [uno], [sinEnlace]);
    const { diaId } = await guardado(e.cuenta.propietario, envio);

    await enlazarConCultivos(e.formas.porDia);
    const despues = await pantallaDe('2026-05-23');

    expect(despues.formas.find((f: { formaDeLaborId: string }) => f.formaDeLaborId === e.formas.porDia).enSiembra).toBe(
      true,
    );
    expect(despues.tarjetas).toHaveLength(1);
    expect(despues.tarjetas[0]).not.toHaveProperty('general');

    const escogida = { tarjetas: [{ ...sinEnlace, general: true }], motivo: 'Sí fue trabajo general' };
    const corregido = await corregir(e.cuenta.propietario, diaId, correccion(envio, escogida));

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    const { cuerpo: dia } = await e.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${diaId}`);
    expect(dia.tarjetas).toEqual([expect.objectContaining({ general: true })]);
    expect((await pantallaDe('2026-05-23')).tarjetas).toEqual([expect.objectContaining({ general: true })]);
  });

  it('con Cultivos apagado no deja corregir la labor de una siembra, y lo demás sigue funcionando', async () => {
    const [uno] = e.gente as [string];
    const envio = cuerpo('2026-05-15', [uno], [enElLote([uno])]);
    const { diaId } = await guardado(e.cuenta.propietario, envio);
    const apagado = await entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/cultivos`);
    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBeLessThan(300);

    const anulado = await anular(e.cuenta.propietario, diaId);
    const general = await e.cuenta.propietario.post(
      dias.RUTA_DE_DIAS,
      cuerpo('2026-05-18', [uno], [dias.tarjeta(e.deshije, [uno])]),
    );

    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('cultivos_apagado');
    expect(general.estado, JSON.stringify(general.cuerpo)).toBe(201);
    expect(general.cuerpo.labores).toEqual([]);

    // Las labores del último día se siguen proponiendo, sin lugar.
    const consulta = `cuadrillaId=${e.cuadrillaId}&localidadId=${e.escenario.localidadId}&fecha=2026-05-16`;
    const { cuerpo: pantalla } = await e.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);
    expect(pantalla.tarjetas).toHaveLength(1);
    expect(pantalla.tarjetas[0]).not.toHaveProperty('lugar');

    // Apagado tampoco se arrastra lo que se había escogido el 22.
    expect((await pantallaDe('2026-05-24')).tarjetas[0]).not.toHaveProperty('general');

    // Lo guardado apagado (el 18) no lo escogió nadie como trabajo general: al encenderlo se vuelve a preguntar.
    const encendido = await entorno.soporte.put(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/cultivos`);
    expect(encendido.estado, JSON.stringify(encendido.cuerpo)).toBeLessThan(300);
    const alVolver = await pantallaDe('2026-05-19');
    expect(alVolver.siembras).toHaveLength(1);
    expect(alVolver.tarjetas).toHaveLength(1);
    expect(alVolver.tarjetas[0]).not.toHaveProperty('general');
    expect(alVolver.tarjetas[0]).not.toHaveProperty('lugar');
  });
});
