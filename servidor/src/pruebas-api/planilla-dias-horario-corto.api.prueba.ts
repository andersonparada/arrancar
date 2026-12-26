/**
 * SABADO-2 por la API: el día corto se anota sobre sus horas; lo anotado y lo aprobado no cambian con la configuración
 * (`diseno-dia-de-la-cuadrilla.md` §6.4, paso 2).
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar, crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { BAJO_MINIMO } from './planilla-embargos-reintegro.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
const HORARIOS = '/api/planilla/horarios-cortos';

let de: dias.EscenarioDelDia;
let conJornal: string;
let seFueAntes: string;
let porHora: string;
let cuadrillaId: string;
let sabadoId: string;
let planillaId: string;

const SABADO = '2026-03-07';
const SABADO_ABIERTO = '2026-03-14';

const horario = (cambios: Record<string, unknown> = {}) => ({
  ...{ diaDeLaSemana: 6, modo: 'corto', horas: '4', vigenteDesde: '2026-01-01', motivo: 'Así se trabaja aquí' },
  ...cambios,
});

const tarjetas = (horas: string) => [
  dias.tarjeta(de.formas.porDia, [conJornal, seFueAntes]),
  dias.tarjeta(de.formas.porHora, [porHora], { orden: 2, renglones: [{ persona: porHora, horas }] }),
];

async function anotar(fecha: string): Promise<{ diaId: string }> {
  const sabado = fecha === SABADO || fecha === SABADO_ABIERTO;
  const personas = [conJornal, seFueAntes, porHora].map((id) =>
    dias.presente(id, sabado && id === seFueAntes ? { horas: '3', causaDelDiaIncompleto: 'acordado' } : {}),
  );
  const datos = { cuadrillaId, fecha, personas, tarjetas: tarjetas(sabado ? '4' : '8') };
  const cuerpo = dias.cuerpoDelDia(de.escenario, { ...datos, ...(sabado ? { horasDelDiaCorto: '4' } : {}) });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { diaId: string };
}

async function salarioDe(trabajadorId: string) {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select sum(l.monto)::text as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id and r.vigente
      where r.trabajador_id = $1 and l.naturaleza = 'salario_ordinario'`,
    [trabajadorId],
  );
  return fila!.monto;
}

const asistenciasDe = (fecha: string) =>
  comoPropietario<{ trabajador_id: string; parte: string; causa: string | null; de_la_jornada: string | null }>(
    `select a.trabajador_id, a.parte::text, a.causa_del_dia_incompleto as causa, a.parte_de_la_jornada::text as de_la_jornada
       from planilla.asistencias_del_dia a join planilla.dias_de_cuadrilla d on d.id = a.dia_id
      where d.fecha = $1 and a.vigente and d.cuadrilla_id = $2`,
    [fecha, cuadrillaId],
  );

const novedadesDe = (trabajadorId: string, fecha: string) =>
  comoPropietario(
    `select id, clase, cantidad::text, precio::text from planilla.novedades
      where trabajador_id = $1 and fecha = $2 and estado = 'vigente' order by id`,
    [trabajadorId, fecha],
  );

async function corregir(diaId: string, horasDelDiaCorto: string, enTarjetas: unknown[]) {
  const abierto = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${diaId}`);
  const personas = [conJornal, seFueAntes, porHora].map((id) =>
    dias.presente(id, id === seFueAntes ? { horas: '3', causaDelDiaIncompleto: 'acordado' } : {}),
  );
  return de.cuenta.propietario.put(`${dias.RUTA_DE_DIAS}/${diaId}`, {
    ...{ claveDeIdempotencia: randomUUID(), motivo: 'El horario era otro ese día', horasDelDiaCorto },
    version: (abierto.cuerpo as { version: number }).version,
    ...{ personas, tarjetas: enTarjetas },
  });
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día corto', 'propietariodiacorto');
  [, conJornal, seFueAntes] = de.gente as [string, string, string];
  const puestoId = await crearPuesto(de.cuenta, { tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  [porHora] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
  cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
  const definido = await de.cuenta.propietario.post(HORARIOS, horario());
  expect(definido.estado, JSON.stringify(definido.cuerpo)).toBe(201);
  for (const dia of ['02', '03', '04', '05', '06']) await anotar(`2026-03-${dia}`);
  sabadoId = (await anotar(SABADO)).diaId;
  planillaId = (await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0)).id;
  const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}, 180_000);

describe('el día corto', () => {
  it('quien vino cuenta el día; quien se fue a las 3 horas, tres cuartos (Q130 de jornal)', async () => {
    const filas = await asistenciasDe(SABADO);
    const suya = (id: string) => filas.find((f) => f.trabajador_id === id);

    expect(suya(conJornal)).toMatchObject({ parte: '1.0000', causa: 'horario_normal', de_la_jornada: '0.5000' });
    expect(suya(seFueAntes)).toMatchObject({ parte: '0.7500', causa: 'acordado', de_la_jornada: '0.5000' });
    // 5.75 días de Q130 y el séptimo en proporción (747.50 + 124.58).
    expect(await salarioDe(seFueAntes)).toBe('872.08');
    expect(await salarioDe(conJornal)).toBe('910.00');
    // Cinco días de 8 horas a Q16, el sábado 64 + 64 y el séptimo.
    expect(await salarioDe(porHora)).toBe('896.00');
  });

  it('el libro cuenta las horas de verdad y el recibo, los días', async () => {
    const [tiempo] = await comoPropietario<{ contados: string; trabajados: string }>(
      `select f.contados::numeric(6,2)::text as contados, f.trabajados::numeric(6,4)::text as trabajados
         from planilla.recibos r, set_config('app.empresa_id', r.empresa_id::text, true) e,
              planilla.tiempo_trabajado_del_recibo(r.id) f
        where r.trabajador_id = $1 and r.vigente`,
      [seFueAntes],
    );

    // 5 días y 3 horas de 8: 43 horas.
    expect(tiempo).toEqual({ contados: '5.75', trabajados: '5.3750' });
  });

  it('el día abierto muestra con qué horario se anotó y pide el mismo al anotar otro', async () => {
    const abierto = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/${sabadoId}`);
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const personas = [dias.presente(de.gente[5]!)];
    const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId: otra, fecha: '2026-03-14', personas });

    const sinHorario = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(abierto.cuerpo.horasDelDiaCorto).toBe('4.00');
    expect(sinHorario.cuerpo.error.codigo).toBe('horario_cambiado');
  });

  it('cambiar el horario no toca lo anotado; el botón rehace un día abierto y deja auditoría', async () => {
    const { diaId } = await anotar(SABADO_ABIERTO);
    const nuevo = await de.cuenta.propietario.post(HORARIOS, horario({ horas: '6', vigenteDesde: '2026-02-01' }));
    const antes = await asistenciasDe(SABADO_ABIERTO);

    const rehecho = await corregir(diaId, '6', tarjetas('4'));

    expect(nuevo.cuerpo.diasAnotados).toBeGreaterThanOrEqual(2);
    expect(antes.find((f) => f.trabajador_id === conJornal)!.de_la_jornada).toBe('0.5000');
    expect(rehecho.estado, JSON.stringify(rehecho.cuerpo)).toBe(200);
    const despues = await asistenciasDe(SABADO_ABIERTO);
    expect(despues.find((f) => f.trabajador_id === conJornal)!.de_la_jornada).toBe('0.7500');
    expect(despues.find((f) => f.trabajador_id === seFueAntes)).toMatchObject({ parte: '0.5000' });
    const [rastro] = await comoPropietario<{ horas: string }>(
      `select anterior->>'horasDelDiaCorto' as horas from core.auditoria
        where recurso = 'planilla.dias-de-cuadrilla' and registro_id = $1 and accion = 'corregir'`,
      [diaId],
    );
    expect(rastro!.horas).toBe('4.00');
  });

  it('con alguien en una planilla aprobada, cambiar el horario del día se rechaza', async () => {
    const aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Quien',
      apellidos: 'Aprueba',
      permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
    });
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    await de.cuenta.propietario.post(HORARIOS, horario({ horas: '5', vigenteDesde: '2026-03-01' }));

    const respuesta = await corregir(sabadoId, '5', tarjetas('4'));

    expect(respuesta.cuerpo.error.codigo).toBe('persona_en_planilla');
  });

  it('el precio que llega después usa lo que decía el pago por hora al anotar', async () => {
    const forma = await dias.crearForma(de.cuenta, { forma: 'hora', usaJornalDeLaPersona: false });
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    await de.cuenta.propietario.post(HORARIOS, horario({ cuadrillaId: otra }));
    const enForma = [dias.tarjeta(forma, [porHora], { renglones: [{ persona: porHora, horas: '4' }] })];
    const datos = { cuadrillaId: otra, fecha: '2026-03-21', tarjetas: enForma, horasDelDiaCorto: '4' };
    const cuerpo = dias.cuerpoDelDia(de.escenario, { ...datos, personas: [dias.presente(porHora)] });
    const guardado = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(201);
    await configurar({ entorno, cuenta: de.cuenta }, 'planilla.dias.dia_corto_por_hora', 'minimo_garantizado');

    const puesto = await de.cuenta.propietario.post('/api/planilla/precios-de-labor', {
      ...{ formaDeLaborId: forma, localidadId: null, precio: '16', vigenteDesde: '2026-03-02' },
      ...{ motivo: 'Precio de la temporada', acuerdoFirmadoEn: null },
    });

    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
    const nacidas = await comoPropietario<{ clase: string }>(
      `select clase from planilla.novedades where trabajador_id = $1 and fecha = $2 and estado = 'vigente' order by clase`,
      [porHora, '2026-03-21'],
    );
    expect(nacidas.map((n) => n.clase)).toEqual(['dias', 'horas_ordinarias']);
  });

  it('un sábado del paso 1 se corrige y paga lo mismo; con «oficina», quien no fija horarios no responde', async () => {
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const api = de.cuenta.propietario;
    await api.post(HORARIOS, horario({ cuadrillaId: otra, modo: 'se_pregunta', horas: null }));
    const [primero, segundo] = [de.gente[6]!, de.gente[7]!];
    const delPaso1 = dias.presente(primero, { medioDia: true, causaDelDiaIncompleto: 'horario_normal' });
    const datos = { cuadrillaId: otra, fecha: '2026-03-28', personas: [delPaso1] };
    const guardado = await api.post(dias.RUTA_DE_DIAS, dias.cuerpoDelDia(de.escenario, datos));
    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(201);
    await api.post(HORARIOS, horario({ cuadrillaId: otra, vigenteDesde: '2026-03-01' }));
    await configurar({ entorno, cuenta: de.cuenta }, 'planilla.dias.quien_dice_el_dia_corto', 'oficina');
    const antes = await novedadesDe(primero, '2026-03-28');

    const corregido = await api.put(`${dias.RUTA_DE_DIAS}/${(guardado.cuerpo as { diaId: string }).diaId}`, {
      ...{ claveDeIdempotencia: randomUUID(), version: 1, motivo: 'Faltaba anotar a otra persona' },
      personas: [delPaso1, dias.presente(segundo)],
      tarjetas: [],
    });

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(await novedadesDe(primero, '2026-03-28')).toEqual(antes);
    const caporal = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'El',
      apellidos: 'Caporal',
      permisos: [
        'planilla.dias-de-cuadrilla.crear',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const sinFijar = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    await api.post(HORARIOS, horario({ cuadrillaId: sinFijar, modo: 'se_pregunta', horas: null }));
    const suyo = { cuadrillaId: sinFijar, fecha: '2026-03-28', horasDelDiaCorto: '4' };
    const cuerpo = dias.cuerpoDelDia(de.escenario, { ...suyo, personas: [dias.presente(de.gente[8]!)] });

    const respuesta = await caporal.post(dias.RUTA_DE_DIAS, cuerpo);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('horario_solo_la_oficina');
  });

  it('con la extra desde el límite, lo que cabe en la semana espera a la oficina con lo que lleva', async () => {
    const api = de.cuenta.propietario;
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    const persona = de.gente[9]!;
    await configurar({ entorno, cuenta: de.cuenta }, 'planilla.dias.extra_del_dia_corto', 'desde_el_limite_semanal');
    await api.post(HORARIOS, horario({ cuadrillaId: otra }));
    const anotarSuyo = async (fecha: string, cambios: Record<string, unknown> = {}) => {
      const sabado = fecha === '2026-04-11' ? { horasDelDiaCorto: '4' } : {};
      const datos = { cuadrillaId: otra, fecha, personas: [dias.presente(persona, cambios)], ...sabado };
      const respuesta = await api.post(dias.RUTA_DE_DIAS, dias.cuerpoDelDia(de.escenario, datos));
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    };
    for (const dia of ['06', '07', '08', '09']) await anotarSuyo(`2026-04-${dia}`);

    await anotarSuyo('2026-04-11', { horasExtra: '2' });

    const pendientes = await api.get(`${dias.RUTA_DE_DIAS}/pendientes`);
    const suyo = (pendientes.cuerpo.porAtender as Record<string, unknown>[]).find((p) => p.trabajadorId === persona);
    expect(suyo, JSON.stringify(pendientes.cuerpo)).toMatchObject({
      causa: 'horas_antes_del_limite',
      semana: { lleva: '36.00', limite: '44.00' },
    });
  });

  it('al segundo sábado seguido en que todos salen antes, avisa que ya puede ser costumbre', async () => {
    const api = de.cuenta.propietario;
    const otra = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
    await api.post(HORARIOS, horario({ cuadrillaId: otra, modo: 'se_pregunta', horas: null }));
    const salenAntes = async (fecha: string) => {
      const personas = [dias.presente(de.gente[10]!, { medioDia: true, causaDelDiaIncompleto: 'acordado' })];
      const cuerpo = dias.cuerpoDelDia(de.escenario, { cuadrillaId: otra, fecha, personas });
      const respuesta = await api.post(dias.RUTA_DE_DIAS, cuerpo);
      const avisos = (respuesta.cuerpo.avisos ?? []) as { codigo: string; mensaje: string }[];
      return avisos.find((a) => a.codigo === 'todos_pidieron_salir_antes')?.mensaje;
    };

    const primero = await salenAntes('2026-04-18');
    const segundo = await salenAntes('2026-04-25');

    expect(primero).toBe('Es sábado y todos pidieron salir antes. Avise a la oficina.');
    expect(segundo).toContain('Ya van 2 sábados');
  });
});
