import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const REGISTROS = '/api/ganaderia/registros-diarios';
const ESPECIES = '/api/configuracion/ganaderia.especies.habilitadas';

// El día de Guatemala, que es con el que el servidor revisa que la fecha no sea futura.
const hoy = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);
const haceDias = (dias: number): string => new Date(Date.parse(hoy) - dias * 86_400_000).toISOString().slice(0, 10);

beforeAll(async () => {
  await e.preparar('Registro del día', 'duenoregistrodiario');
  e.publicarPermisos();
  const valor = ['bovino', 'ovino', 'ave'];
  expect((await entorno.soporte.put(ESPECIES, { nivel: 'empresa', valor })).estado).toBeLessThan(300);
});

async function gallinero(cambios: Record<string, unknown> = {}): Promise<string> {
  const lote = await e.lote({ especie: 'ave', finalidad: 'postura', ...cambios });
  const entrada = await e.entrada(lote, { categoria: 'gallina', cabezas: 20, fecha: haceDias(10) });
  expect(entrada.estado, JSON.stringify(entrada.cuerpo)).toBe(201);
  return lote;
}

const anotar = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(`${LOTES}/${loteId}/registros-diarios`, {
    fecha: hoy,
    huevosBuenos: 15,
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const registrosDe = async (loteId: string) => (await e.propietario.get(`${LOTES}/${loteId}/registros-diarios`)).cuerpo;
const movimientosDe = async (loteId: string) =>
  (await e.propietario.get(`${LOTES}/${loteId}/movimientos`)).cuerpo.movimientos;

/** `huevos_recogidos` como la llama la aplicación, con la empresa fijada. */
async function recogidos(empresaId: string, loteId: string) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query(`select set_config('app.empresa_id', $1, false)`, [empresaId]);
    const consulta = `select fecha::text, buenos, sucios, en_retiro as "enRetiro"
      from ganaderia.huevos_recogidos('2000-01-01', '2100-01-01') where lote_id = $1 order by fecha`;
    return (await conexion.query(consulta, [loteId])).rows;
  } finally {
    await conexion.end();
  }
}

describe('el registro del día de un lote', () => {
  it('suma las recogidas del día, resume lo anotado y calcula la postura', async () => {
    const lote = await gallinero();
    const primero = await anotar(lote, { huevosSucios: 1, alimentoKg: '2.50', muertes: 1 });
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);
    expect((await anotar(lote, { huevosBuenos: 3 })).estado).toBe(201);

    const resumen = (await e.propietario.get(`${REGISTROS}/resumen`)).cuerpo as { loteId: string }[];
    const postura = (await e.propietario.get(`${LOTES}/${lote}/postura`)).cuerpo;

    expect(resumen.find((r) => r.loteId === lote)).toMatchObject({ huevos: 19, muertes: 1, alimentoKg: '2.50' });
    expect(postura).toMatchObject({ puestos: 19, gallinasDia: 20, porcentaje: 95, alimentoKg: 2.5 });
    expect(await recogidos(e.cuenta.empresaId, lote)).toEqual([{ fecha: hoy, buenos: 18, sucios: 1, enRetiro: false }]);
  });

  it('reintentar no duplica nada; con la causa pendiente no se guarda nada', async () => {
    const lote = await gallinero();
    const captura = { claveDeCaptura: randomUUID(), muertes: 1 };
    await anotar(lote, captura);

    const repetido = await anotar(lote, captura);
    const distinto = await anotar(lote, { ...captura, huevosBuenos: 2 });
    const sinCausa = await anotar(lote, { muertes: 10 });

    expect(repetido.cuerpo).toMatchObject({ repetido: true, registro: { muertes: 1 } });
    expect(distinto.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
    expect(sinCausa.cuerpo.error.codigo).toBe('mortalidad_pide_causa');
    expect(await registrosDe(lote)).toHaveLength(1);
    expect(await movimientosDe(lote)).toHaveLength(2);
  });

  it('corregir o anular no cambia las cabezas', async () => {
    const lote = await gallinero();
    const { registro } = (await anotar(lote, { muertes: 1 })).cuerpo;

    const corregido = await anotar(lote, { huevosBuenos: 12, corrigeA: registro.id });
    const motivo = { motivo: 'Era otro gallinero' };
    const anulado = await e.propietario.post(`${REGISTROS}/${corregido.cuerpo.registro.id}/anulacion`, motivo);

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado' });
    expect((await registrosDe(lote)).map((r: { estado: string }) => r.estado)).toEqual(['anulado', 'anulado']);
    expect(await movimientosDe(lote)).toHaveLength(2);
    expect(await recogidos(e.cuenta.empresaId, lote)).toEqual([]);
  });

  it('un lote con registros no se elimina, aunque no tenga aves', async () => {
    const lote = await e.lote({ especie: 'ave', finalidad: 'postura' });
    const anotado = await anotar(lote, { huevosBuenos: null, alimentoKg: '5' });
    expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);

    expect((await e.propietario.delete(`${LOTES}/${lote}`)).cuerpo.error.codigo).toBe('en_uso');
  });

  it('el traslado del lote no se anota antes del último registro ni se anula después de anotar en el destino', async () => {
    const lote = await gallinero();
    expect((await anotar(lote)).estado).toBe(201);
    const traslado = (fecha: string) =>
      e.propietario.post('/api/ganaderia/traslados', {
        ...{ fecha, loteId: lote, localidadDeDestinoId: e.otraFinca, claveDeCaptura: randomUUID() },
      });

    const antes = await traslado(haceDias(1));
    const hecho = await traslado(hoy);
    expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(201);
    const alla = (await anotar(lote)).cuerpo.registro;
    const trasladoId = hecho.cuerpo.id ?? hecho.cuerpo.traslado.id;
    const anular = () => e.propietario.post(`/api/ganaderia/traslados/${trasladoId}/anulacion`, { motivo: 'No salió' });

    expect(antes.cuerpo.error.codigo).toBe('fecha_anterior_a_la_vigente');
    expect(alla.localidadId).toBe(e.otraFinca);
    expect((await anular()).cuerpo.error.codigo).toBe('traslado_no_es_el_ultimo');
  });

  it('quien no tiene acceso a la finca no ve ni anota', async () => {
    const lote = await gallinero();
    await anotar(lote);
    const permisos = ['ver', 'crear', 'anular'].map((accion) => `ganaderia.registros-diarios.${accion}`);
    const otro = await crearUsuarioConPermisos(entorno, e.cuenta, { nombres: 'Sin', apellidos: 'Finca', permisos });

    const lista = await otro.get(`${LOTES}/${lote}/registros-diarios`);
    const anotado = await otro.post(`${LOTES}/${lote}/registros-diarios`, {
      ...{ fecha: hoy, huevosBuenos: 1, claveDeCaptura: randomUUID() },
    });

    expect([lista.estado, anotado.estado]).toEqual([404, 404]);
    expect((await otro.get(`${REGISTROS}/resumen`)).cuerpo).toEqual([]);
  });
});
