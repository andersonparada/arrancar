/**
 * ALTA-3 por la API: con la empresa inscrita en el IGSS, aprobar con personas sin afiliar pide un motivo por planilla y
 * deja la lista en la auditoría; con la configuración apagada, la lista queda igual.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { inscribirEnElIgss } from './planilla-declaraciones.soporte.js';
import * as planillas from './planilla-planillas.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const MOTIVOS = {
  motivoBajoMinimo: 'Acuerdo de la finca por temporada',
  motivoSinDocumento: 'Documentos en trámite',
  motivoDiasSinAnotar: 'Semana de prueba del alta',
};
const SIN_IGSS = 'La dueña consigue el DPI el viernes';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: planillas.EscenarioDePlanilla;
let duena: ClienteApi;

async function planillaCalculada(n: number): Promise<string> {
  const { id } = await planillas.crearPlanillaDeLaSemana(cuenta, escenario, n);
  const fecha = planillas.semana(n).desde;
  const novedades = { novedades: [planillas.novedadDeDias(escenario, fecha)] };
  const anotada = await cuenta.propietario.post(`${planillas.RUTA_DE_PLANILLAS}/${id}/novedades`, novedades);
  expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBe(201);
  const calculo = await cuenta.propietario.post(`${planillas.RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  return id;
}

const aprobar = (id: string, cambios: Record<string, unknown> = {}) =>
  duena.post(`${planillas.RUTA_DE_PLANILLAS}/${id}/aprobar`, { ...MOTIVOS, ...cambios });

const rastros = (id: string) =>
  comoPropietario<{ anterior: { motivo: string | null; sinIgss: unknown[] } }>(
    `select anterior from core.auditoria where registro_id = $1 and accion = 'confirmar' and anterior ? 'sinIgss'`,
    [id],
  );

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Sin IGSS',
    usuario: 'altasinigss',
    modulos: ['terceros', 'planilla'],
  });
  await inscribirEnElIgss(cuenta);
  escenario = await planillas.prepararPlanilla(cuenta);
  duena = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Duena',
    apellidos: 'Sin Igss',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
}, 180_000);

describe('aprobar con personas sin IGSS', () => {
  it('avisa quiénes son, pide un motivo y deja la lista en la auditoría', async () => {
    const id = await planillaCalculada(0);
    const revision = (await duena.get(`${planillas.RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo;

    expect(revision.exigeMotivoSinIgss).toBe(true);
    expect(revision.personasSinIgss).toEqual([
      expect.objectContaining({ trabajadorId: escenario.trabajadorId, enTramite: false }),
    ]);
    const sinMotivo = await aprobar(id);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_sin_igss_al_aprobar_requerido');

    const aprobada = await aprobar(id, { motivoSinIgss: SIN_IGSS });

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const [rastro] = await rastros(id);
    expect(rastro!.anterior.motivo).toBe(SIN_IGSS);
    expect(rastro!.anterior.sinIgss).toHaveLength(1);
  });

  it('con la configuración apagada aprueba sin motivo, y la lista queda igual', async () => {
    await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_sin_igss', false);
    const id = await planillaCalculada(1);

    const aprobada = await aprobar(id);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    expect(await rastros(id)).toEqual([
      expect.objectContaining({ anterior: expect.objectContaining({ motivo: null }) }),
    ]);
  });
});
