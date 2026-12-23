import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import * as de5 from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias, semana } from './planilla-planillas.soporte.js';

/** PL-DIA-6a: a quien se quita del día también le cuenta su planilla, para el motivo y para los avisos. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const MOTIVO = 'Ese día no llegaron a trabajar';
const codigos = (cuerpo: { avisos: { codigo: string }[] }) => cuerpo.avisos.map((a) => a.codigo);

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día que se vacía', 'propietariodiavaciado');
}, 120_000);

/** Con un jornal de otra persona, para que la planilla tenga a quién calcular. */
async function calculada(planillaId: string, { trabajadorId, fecha }: { trabajadorId: string; fecha: string }) {
  const novedades = [novedadDeDias({ ...de.escenario, trabajadorId }, fecha)];
  const anotadas = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, { novedades });
  expect(anotadas.estado, JSON.stringify(anotadas.cuerpo)).toBeLessThan(300);
  const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}

/** Se anota después de calcular o aprobar: sus novedades quedan libres. */
async function diaAtrasado(fecha: string, personas: string[]) {
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
    fecha,
    personas: personas.map((persona) => dias.presente(persona)),
  });
  return { cuerpo, ...(await de5.guardado(de.cuenta.propietario, cuerpo)) };
}

/** Sin motivo se rechaza y nada cambia; con él se guarda. */
async function corregirConMotivo(diaId: string, cuerpo: Record<string, unknown>) {
  const antes = await de5.novedadesVigentes(diaId);
  const sinMotivo = await de5.corregir(de.cuenta.propietario, diaId, cuerpo);
  expect(sinMotivo.cuerpo.error?.codigo, JSON.stringify(sinMotivo.cuerpo)).toBe('motivo_de_correccion_requerido');
  expect(await de5.novedadesVigentes(diaId)).toEqual(antes);

  const conMotivo = await de5.corregir(de.cuenta.propietario, diaId, { ...cuerpo, motivo: MOTIVO });
  expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
  expect((await de5.auditoriaDelDia(diaId)).map((r) => r.motivo)).toEqual([MOTIVO]);
  return conMotivo.cuerpo;
}

async function personaDeOtroGrupo(): Promise<{ persona: string; companero: string; grupoDePagoId: string }> {
  const grupo = await de.cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'OTRO',
    nombre: 'Otro grupo',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  expect(grupo.estado, JSON.stringify(grupo.cuerpo)).toBe(201);
  const grupoDePagoId = grupo.cuerpo.id as string;
  const escenario = { ...de.escenario, grupoDePagoId };
  const puesto = await de.cuenta.propietario.get(`/api/planilla/trabajadores/${de.gente[1]}`);
  const puestoId = puesto.cuerpo.condiciones[0].puestoId as string;
  const [persona, companero] = await dias.darDeAltaVarias(de.cuenta, escenario, { cuantas: 2, puestoId });
  return { persona: persona!, companero: companero!, grupoDePagoId };
}

describe('quitar gente de un día con la planilla ya hecha', () => {
  it('vaciar el día con la planilla calculada pide motivo y avisa que se calcule de nuevo', async () => {
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0);
    await calculada(planilla.id, { trabajadorId: de.gente[9]!, fecha: '2026-03-02' });
    const hecho = await diaAtrasado('2026-03-03', [de.gente[1]!, de.gente[2]!]);
    const vacio = { nadieTrabajo: true, personas: [], tarjetas: [] };

    const respuesta = await corregirConMotivo(hecho.diaId, de5.correccion(hecho.cuerpo, vacio));

    expect(codigos(respuesta)).toContain('planilla_por_recalcular');
    expect(await de5.novedadesVigentes(hecho.diaId)).toEqual([]);
  }, 60_000);

  it('quitar a uno con la planilla aprobada pide motivo y no dice que se pagará aparte', async () => {
    const aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Aprueba',
      apellidos: 'Semanas',
      permisos: [
        'planilla.planillas.ver',
        'planilla.planillas.aprobar',
        'planilla.montos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 1);
    await calculada(planilla.id, { trabajadorId: de.gente[9]!, fecha: '2026-03-09' });
    const aprobacion = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    });
    expect(aprobacion.estado, JSON.stringify(aprobacion.cuerpo)).toBe(200);
    const queda = de.gente[3]!;
    const hecho = await diaAtrasado('2026-03-10', [queda, de.gente[4]!]);

    const cambios = { personas: [dias.presente(queda)] };
    const respuesta = await corregirConMotivo(hecho.diaId, de5.correccion(hecho.cuerpo, cambios));

    expect(codigos(respuesta)).toContain('ya_no_se_pagara');
    expect(codigos(respuesta)).not.toContain('se_pagara_aparte');
  }, 60_000);

  it('quitar solo al de otro grupo cuya planilla está calculada pide motivo', async () => {
    const otro = await personaDeOtroGrupo();
    const planilla = await de.cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: otro.grupoDePagoId,
      ...semana(2),
    });
    expect(planilla.estado, JSON.stringify(planilla.cuerpo)).toBe(201);
    await calculada(planilla.cuerpo.id as string, { trabajadorId: otro.companero, fecha: '2026-03-16' });
    const queda = de.gente[5]!;
    const hecho = await diaAtrasado('2026-03-17', [queda, otro.persona]);

    const cambios = { personas: [dias.presente(queda)] };
    const respuesta = await corregirConMotivo(hecho.diaId, de5.correccion(hecho.cuerpo, cambios));

    expect(codigos(respuesta)).toContain('planilla_por_recalcular');
  }, 60_000);
});
