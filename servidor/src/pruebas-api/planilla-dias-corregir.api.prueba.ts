import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { crearPuesto, usuarioDeLocalidades } from './planilla-cuadrillas-revision.soporte.js';
import * as de5 from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

/** PL-DIA-6a: abrir, corregir y anular un día guardado. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const MOTIVO = 'Se anotó mal la cantidad de cajas';
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);
const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const guardado = (cuerpo: unknown) => de5.guardado(de.cuenta.propietario, cuerpo);
const corregir = (diaId: string, cuerpo: unknown) => de5.corregir(de.cuenta.propietario, diaId, cuerpo);
const abrir = async (diaId: string) => (await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${diaId}`)).cuerpo;

/** Dos personas: una por día y otra a destajo. */
async function diaDeDos(fecha: string, [uno, otro]: [string, string]) {
  const cuerpo = dia({
    cuadrillaId: await nueva(),
    fecha,
    personas: [dias.presente(uno), dias.presente(otro)],
    tarjetas: [
      dias.tarjeta(de.formas.porDia, [uno]),
      dias.tarjeta(de.formas.porCaja, [otro], { orden: 2, renglones: [{ persona: otro, cantidad: '10' }] }),
    ],
  });
  return { cuerpo, ...(await guardado(cuerpo)) };
}

const conCajas = (hecho: Awaited<ReturnType<typeof diaDeDos>>, persona: string, cantidad: string) => ({
  tarjetas: [
    (hecho.cuerpo.tarjetas as unknown[])[0],
    dias.tarjeta(de.formas.porCaja, [persona], { orden: 2, renglones: [{ persona, cantidad }] }),
  ],
});

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día corregido', 'propietariodiacorregido');
}, 120_000);

describe('corregir un día', () => {
  it('sin cambios no toca nada; al cambiar a uno, lo del otro queda igual y queda el rastro sin precios', async () => {
    const par: [string, string] = [de.gente[1]!, de.gente[2]!];
    const hecho = await diaDeDos('2026-03-02', par);
    const antes = await de5.novedadesVigentes(hecho.diaId);

    const igual = await corregir(hecho.diaId, de5.correccion(hecho.cuerpo));
    expect(igual.estado, JSON.stringify(igual.cuerpo)).toBe(200);
    expect(igual.cuerpo.version).toBe(1);
    expect(await de5.auditoriaDelDia(hecho.diaId)).toEqual([]);

    const cambio = de5.correccion(hecho.cuerpo, conCajas(hecho, par[1], '14'));
    const respuesta = await corregir(hecho.diaId, cambio);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.version).toBe(2);
    const despues = await de5.novedadesVigentes(hecho.diaId);
    const de1 = (lista: typeof antes, id: string) => lista.filter((n) => n.trabajador_id === id);
    expect(de1(despues, par[0])).toEqual(de1(antes, par[0]));
    expect(de1(despues, par[1]).map((n) => Number(n.cantidad))).toEqual([14]);
    const [rastro] = await de5.auditoriaDelDia(hecho.diaId);
    expect(rastro).toMatchObject({ accion: 'corregir', motivo: null });
    expect(JSON.stringify(rastro!.anterior)).toContain('"cantidad":"10.00"');
    expect(JSON.stringify(rastro!.anterior)).not.toMatch(/precio|importe|jornal/i);

    expect((await corregir(hecho.diaId, cambio)).cuerpo).toEqual(respuesta.cuerpo);
    const otroContenido = await corregir(hecho.diaId, { ...cambio, nadieTrabajo: true });
    expect(otroContenido.cuerpo.error?.codigo).toBe('clave_con_otro_contenido');
    const vieja = await corregir(hecho.diaId, de5.correccion(hecho.cuerpo));
    expect(vieja.cuerpo.error?.codigo, JSON.stringify(vieja.cuerpo)).toBe('dia_cambiado');

    // La primera planilla del grupo se propone desde el día anotado más antiguo, no desde la semana de hoy.
    const sugerida = await de.cuenta.propietario.get(
      `${RUTA_DE_PLANILLAS}/sugerencia?grupoDePagoId=${de.escenario.grupoDePagoId}`,
    );
    expect(sugerida.cuerpo).toMatchObject({ primeraDelGrupo: true, primerDiaAnotado: '2026-03-02' });
  });

  it('al abrirlo trae lo escrito sin precios, y reenviarlo tal cual no cambia nada', async () => {
    const [persona, otra] = [de.gente[3]!, de.gente[4]!];
    const cuerpo = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-03',
      personas: [dias.presente(persona, { horasExtra: '4' }), dias.presente(otra, { medioDia: true })],
      tarjetas: [dias.tarjeta(de.formas.porDia, [persona, otra])],
    });
    const { diaId } = await guardado(cuerpo);

    const abierto = await abrir(diaId);
    expect(JSON.stringify(abierto)).not.toMatch(/precio"|importe|jornal/i);
    expect(abierto).toMatchObject({ version: 1, estado: 'vigente', personasQueNoVe: 0 });
    const personas = abierto.personas.map((p: Record<string, unknown>) =>
      dias.presente(p['trabajadorId'] as string, {
        medioDia: p['medioDia'],
        causaDelDiaIncompleto: p['causaDelDiaIncompleto'],
        horasExtra: p['horasExtra'],
      }),
    );

    const respuesta = await corregir(diaId, de5.correccion(cuerpo, { personas }));

    expect(respuesta.cuerpo.version, JSON.stringify(respuesta.cuerpo)).toBe(1);
  });

  it('corregir a quien hizo horas extra no las cuenta dos veces', async () => {
    const persona = de.gente[5]!;
    const cuerpo = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-04',
      personas: [dias.presente(persona, { horasExtra: '4' })],
    });
    const { diaId } = await guardado(cuerpo);

    const personas = [dias.presente(persona, { horasExtra: '3' })];
    const respuesta = await corregir(diaId, de5.correccion(cuerpo, { personas }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(JSON.stringify(respuesta.cuerpo.avisos)).not.toContain('horas_por_revisar');
    const horas = (await de5.novedadesVigentes(diaId)).filter((n) => n.clase === 'horas');
    expect(horas.map((n) => Number(n.cantidad))).toEqual([3]);
  });

  it('a quien no lo anotó se le pide el motivo, y con él queda en la auditoría', async () => {
    const par: [string, string] = [de.gente[6]!, de.gente[7]!];
    const hecho = await diaDeDos('2026-03-05', par);
    const oficina = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Corrige',
      apellidos: 'Oficina',
      permisos: [
        'planilla.dias-de-cuadrilla.editar',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const cuerpo = de5.correccion(hecho.cuerpo, conCajas(hecho, par[1], '11'));

    const sinMotivo = await de5.corregir(oficina, hecho.diaId, cuerpo);
    const conMotivo = await de5.corregir(oficina, hecho.diaId, { ...cuerpo, motivo: MOTIVO });
    const sinPermiso = await de5.anular(oficina, hecho.diaId);

    expect(sinMotivo.cuerpo.error?.codigo, JSON.stringify(sinMotivo.cuerpo)).toBe('motivo_de_correccion_requerido');
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
    expect(sinPermiso.estado).toBe(403);
    expect((await de5.auditoriaDelDia(hecho.diaId)).map((r) => r.motivo)).toEqual([MOTIVO]);
  });
});

describe('anular un día', () => {
  it('anula sus novedades, deja el rastro y la fecha libre para anotarlo de nuevo', async () => {
    const par: [string, string] = [de.gente[8]!, de.gente[9]!];
    const hecho = await diaDeDos('2026-03-06', par);

    const corto = await de5.anular(de.cuenta.propietario, hecho.diaId, 'mal');
    const respuesta = await de5.anular(de.cuenta.propietario, hecho.diaId);
    const otraVez = await de5.anular(de.cuenta.propietario, hecho.diaId);

    expect(corto.estado).toBe(400);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(otraVez.cuerpo.error?.codigo).toBe('dia_no_editable');
    expect(await de5.novedadesVigentes(hecho.diaId)).toEqual([]);
    expect((await de5.auditoriaDelDia(hecho.diaId)).map((r) => r.accion)).toEqual(['anular']);
    expect(await abrir(hecho.diaId)).toMatchObject({ estado: 'anulado', personas: [], tarjetas: [] });
    await guardado({ ...hecho.cuerpo, claveDeIdempotencia: randomUUID() });
  });

  it('otra empresa no encuentra el día', async () => {
    const hecho = await diaDeDos('2026-03-07', [de.gente[10]!, de.gente[11]!]);
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'Corrige ajeno',
      usuario: 'propietariocorrigeajeno',
      modulos: ['terceros', 'planilla'],
    });

    expect((await ajena.propietario.get(`${dias.RUTA_DE_DIAS}/${hecho.diaId}`)).estado).toBe(404);
    expect((await de5.corregir(ajena.propietario, hecho.diaId, de5.correccion(hecho.cuerpo))).estado).toBe(404);
    expect((await de5.anular(ajena.propietario, hecho.diaId)).estado).toBe(404);
  });
});

describe('personas que no se ven', () => {
  it('con alguien con sueldo que el usuario no ve, se rechaza y nadie se borra', async () => {
    const puestoId = await crearPuesto(de.cuenta, {
      tipoDePago: 'sueldo',
      salarioBase: '4500',
      unidadDelSalario: 'mes',
    });
    const [conSueldo] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
    const jornalero = de.gente[12]!;
    const cuerpo = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-09',
      personas: [dias.presente(jornalero), dias.presente(conSueldo)],
    });
    const { diaId } = await guardado(cuerpo);
    const otraFinca = (await prepararEscenario(de.cuenta)).localidadId;
    await comoPropietario('update planilla.trabajadores set localidad_id = $1 where id = $2', [otraFinca, conSueldo]);
    const caporal = await usuarioDeLocalidades(entorno, de.cuenta, {
      nombre: 'Parcial',
      permisos: ['ver', 'editar', 'anular'].map((a) => `planilla.dias-de-cuadrilla.${a}`),
      localidadIds: [de.escenario.localidadId],
    });

    const abierto = await caporal.get(`${dias.RUTA_DE_DIAS}/${diaId}`);
    const soloElVisible = { personas: [dias.presente(jornalero)], motivo: MOTIVO };
    const corregido = await de5.corregir(caporal, diaId, de5.correccion(cuerpo, soloElVisible));
    const anulado = await de5.anular(caporal, diaId);

    expect(abierto.cuerpo.personasQueNoVe).toBe(1);
    expect(JSON.stringify(abierto.cuerpo)).not.toContain(conSueldo);
    expect(corregido.cuerpo.error?.codigo, JSON.stringify(corregido.cuerpo)).toBe('dia_fuera_de_alcance');
    expect(anulado.cuerpo.error?.codigo).toBe('dia_fuera_de_alcance');
    expect((await abrir(diaId)).personas).toHaveLength(2);
  });
});

describe('quien ya está en una planilla', () => {
  it('no se cambia ni se anula; a quien faltaba sí se le agrega, con motivo', async () => {
    const [tomada, otra, faltaba] = [de.gente[13]!, de.gente[14]!, de.gente[15]!];
    const hecho = await diaDeDos('2026-03-16', [tomada, otra]);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 2);
    const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    const abierto = await abrir(hecho.diaId);
    expect(abierto.personas.every((p: { enPlanilla: unknown }) => p.enPlanilla !== null)).toBe(true);

    const cambiada = de5.correccion(hecho.cuerpo, { ...conCajas(hecho, otra, '20'), motivo: MOTIVO });
    const rechazada = await corregir(hecho.diaId, cambiada);
    const anulada = await de5.anular(de.cuenta.propietario, hecho.diaId);
    const conUnaMas = { personas: [...(hecho.cuerpo.personas as unknown[]), dias.presente(faltaba)] };
    const sinMotivo = await corregir(hecho.diaId, de5.correccion(hecho.cuerpo, conUnaMas));
    const agregada = await corregir(hecho.diaId, de5.correccion(hecho.cuerpo, { ...conUnaMas, motivo: MOTIVO }));

    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('persona_en_planilla');
    expect(rechazada.cuerpo.error.mensaje).toContain('del 16/03/2026 al 22/03/2026');
    expect(anulada.cuerpo.error?.codigo).toBe('persona_en_planilla');
    expect(sinMotivo.cuerpo.error?.codigo).toBe('motivo_de_correccion_requerido');
    expect(agregada.estado, JSON.stringify(agregada.cuerpo)).toBe(200);
    expect(agregada.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toContain('planilla_por_recalcular');
    const deFaltaba = (await de5.novedadesVigentes(hecho.diaId)).filter((n) => n.trabajador_id === faltaba);
    expect(deFaltaba).toHaveLength(1);
  }, 60_000);
});
