import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
/** Otro usuario para el lote: el límite de 10 terminaciones por minuto es por usuario y esta prueba pide más. */
let delLote: ClienteApi;

const RUTA = '/api/planilla/trabajadores';
const FIN = '2026-05-15';

async function altaIndefinida(): Promise<string> {
  const persona = await nuevaPersona(cuenta);
  const cuerpo = altaDeTrabajador(
    { ...escenario, terceroId: persona },
    { relacion: { tipoDeContrato: 'indefinido', fechaDeFinEstimada: null } },
  );
  const alta = await cuenta.propietario.post(RUTA, cuerpo);
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return alta.cuerpo.trabajador.id as string;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Terminacion escrita',
    usuario: 'propietarioterminaescrita',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  delLote = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lote',
    apellidos: 'Terminador',
    permisos: [
      'planilla.trabajadores.ver',
      'planilla.trabajadores.editar',
      'empresas.localidades.ver-todas',
      'planilla.grupos-de-pago.ver-todos',
    ],
  });
});

const individual = (id: string, cuerpo: Record<string, unknown>) =>
  cuenta.propietario.post(`${RUTA}/${id}/terminar`, { fechaDeFin: FIN, confirmoSinInamovilidad: true, ...cuerpo });

const enLote = (ids: string[], cuerpo: Record<string, unknown>) =>
  delLote.post(`${RUTA}/terminar-en-lote`, {
    trabajadorIds: ids,
    fechaDeFin: FIN,
    confirmoSinInamovilidad: true,
    ...cuerpo,
  });

describe('la renuncia y el mutuo acuerdo constan por escrito (CT arts. 30 y 83)', () => {
  it('sin la casilla la terminación individual se rechaza y con ella queda en el detalle de la auditoría', async () => {
    const id = await altaIndefinida();
    for (const causaDeFin of ['renuncia', 'mutuo_acuerdo']) {
      const rechazada = await individual(id, { causaDeFin });
      expect(rechazada.estado).toBe(400);
      expect(rechazada.cuerpo.error.codigo).toBe('constancia_de_renuncia_requerida');
    }
    const hecha = await individual(id, { causaDeFin: 'renuncia', constaPorEscrito: true });
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
    const rastro = await comoPropietario<{ anterior: Record<string, unknown> }>(
      `select anterior from core.auditoria where recurso = 'planilla.trabajadores' and registro_id = $1 and accion = 'cerrar'`,
      [id],
    );
    expect(rastro[0]!.anterior).toMatchObject({ constaPorEscrito: true, confirmoSinInamovilidad: true });
  });

  it('otras causas no piden la casilla', async () => {
    const id = await altaIndefinida();
    const hecha = await individual(id, { causaDeFin: 'despido_injustificado' });
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
  });
});

describe('despido indirecto', () => {
  it('se guarda sin exigir la casilla y la base rechaza una causa inventada', async () => {
    const id = await altaIndefinida();
    const hecha = await individual(id, { causaDeFin: 'despido_indirecto' });
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
    const guardada = await comoPropietario<{ causa_de_fin: string }>(
      `select causa_de_fin from planilla.relaciones_laborales where trabajador_id = $1`,
      [id],
    );
    expect(guardada[0]!.causa_de_fin).toBe('despido_indirecto');
    await expect(
      comoPropietario(`update planilla.relaciones_laborales set causa_de_fin = 'inventada' where trabajador_id = $1`, [
        id,
      ]),
    ).rejects.toMatchObject({ code: '23514' });
  });
});

describe('las causas del lote', () => {
  it('el lote no admite renuncia, mutuo acuerdo ni las demás causas', async () => {
    const id = await altaIndefinida();
    for (const causaDeFin of [
      'renuncia',
      'mutuo_acuerdo',
      'despido_justificado',
      'despido_indirecto',
      'fallecimiento',
      'otra',
    ]) {
      const rechazado = await enLote([id], { causaDeFin, constanciasPorEscrito: [id] });
      expect(rechazado.estado, causaDeFin).toBe(422);
      expect(rechazado.cuerpo.error.codigo).toBe('causa_no_permitida_en_el_lote');
    }
  });

  it('con renuncia propia, el lote exige la casilla de esa persona y no termina a nadie sin ella', async () => {
    const [renuncia, otra] = [await altaIndefinida(), await altaIndefinida()];
    const sinCasilla = await enLote([renuncia, otra], {
      causaDeFin: 'despido_injustificado',
      causasPorTrabajador: { [renuncia]: 'renuncia' },
    });
    expect(sinCasilla.estado).toBe(400);
    expect(sinCasilla.cuerpo.error.codigo).toBe('constancia_de_renuncia_requerida');
    expect(sinCasilla.cuerpo.error.detalles.trabajadores).toEqual([renuncia]);
    const ok = await enLote([renuncia, otra], {
      causaDeFin: 'despido_injustificado',
      causasPorTrabajador: { [renuncia]: 'renuncia' },
      constanciasPorEscrito: [renuncia],
    });
    expect(ok.estado, JSON.stringify(ok.cuerpo)).toBe(200);
    expect(ok.cuerpo.terminadas).toHaveLength(2);
  });
});
