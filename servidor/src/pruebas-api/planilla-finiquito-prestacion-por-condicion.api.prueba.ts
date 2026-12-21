import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * §26.6: el Bono 14 pagado como concepto fijo de una condición guarda su período al calcular, la ordinaria avisa del riesgo
 * y, aunque la última condición ya no lo pague, el finiquito lo cuenta como pagado y avisa.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let ordinariaId: string;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito prestacion por condicion';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;

/** La condición ya tiene recibos y su disparador la protege: la prueba la prepara saltándolo, como dueño de la base. */
const bono14EnLaCondicion = (accion: 'poner' | 'quitar') =>
  comoPropietario(
    `begin; set local session_replication_role = replica;
     ${
       accion === 'poner'
         ? `insert into planilla.conceptos_de_condicion (empresa_id, condicion_id, concepto_id, localidad_id, grupo_de_pago_id, valor)
            select c.empresa_id, c.id, (select k.id from planilla.conceptos k where k.empresa_id = c.empresa_id and k.naturaleza = 'bono_14' limit 1),
                   c.localidad_id, c.grupo_de_pago_id, 100
              from planilla.condiciones c where c.relacion_id = '${escenario.relacionId}';`
         : `delete from planilla.conceptos_de_condicion where condicion_id in
              (select id from planilla.condiciones where relacion_id = '${escenario.relacionId}');`
     }
     commit;`,
    [],
  );

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito prestacion por condicion',
    usuario: 'propietarioprestacioncond',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Por condicion',
    permisos: [
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

const avisosDe = async (planillaId: string): Promise<string[]> => {
  const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  return recibos[0].avisos.map((aviso: { codigo: string }) => aviso.codigo);
};

describe('Bono 14 pagado por una condición que ya no lo paga', () => {
  it('la ordinaria guarda el período de la línea y avisa del riesgo salarial', async () => {
    await bono14EnLaCondicion('poner');
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
    ordinariaId = planilla.id;
    const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
      novedades: fechas.map((fecha) => novedadDeDias(escenario, fecha)),
    });
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);

    const lineas = await comoPropietario<{ periodo: string | null }>(
      `select l.periodo_de_prestacion::text as periodo from planilla.lineas_de_recibo l
         join planilla.recibos r on r.id = l.recibo_id where r.planilla_id = $1 and l.naturaleza = 'bono_14'`,
      [planilla.id],
    );
    expect(lineas).toEqual([{ periodo: '2025-07-01' }]);
    expect(await avisosDe(planilla.id)).toContain('prestacion_mensualizada_riesgo_salarial');
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO)).estado).toBe(200);
  });

  it('el finiquito la cuenta como pagada, no la paga dos veces y avisa aunque la condición ya no la tenga', async () => {
    await bono14EnLaCondicion('quitar');
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'renuncia',
      constaPorEscrito: true,
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);

    const computo = await comoPropietario<{ ya_pagado: string; monto: string; por_condicion: string }>(
      `select c.ya_pagado::text, c.monto::text, c.parametros->>'pagadoPorCondicion' as por_condicion
         from planilla.computos_de_finiquito c join planilla.recibos r on r.id = c.recibo_id
        where r.planilla_id = $1 and c.prestacion = 'bono_14' and c.periodo_de_prestacion = '2025-07-01'`,
      [creada.cuerpo.id],
    );
    expect(computo).toEqual([{ ya_pagado: '100.00', monto: '0.00', por_condicion: '10000' }]);
    expect(await avisosDe(creada.cuerpo.id)).toContain('prestacion_por_condicion_por_revisar');
    expect(ordinariaId).not.toBe(creada.cuerpo.id);
  });
});
