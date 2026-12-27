import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import { CabezasDeLotesDrizzle } from '../modulos/ganaderia/infraestructura/persistencia/cabezas-de-lotes.drizzle.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
let fincaDelEncargado: string;
let lotePropio: string;
let loteAjeno: string;
let contexto: { empresaId: string; cuentaId: string; usuarioId: string; recursosAlcanceTotal: string[] };

const insertar = (loteId: string, localidadId: string, datos: { tipo: string; fecha: string; cabezas: number }) =>
  comoPropietario(
    `insert into ganaderia.movimientos_de_lote (empresa_id, lote_id, localidad_id, fecha, tipo, categoria, cabezas)
     values ($1, $2, $3, $4, $5, 'oveja', $6)`,
    [e.cuenta.empresaId, loteId, localidadId, datos.fecha, datos.tipo, datos.cabezas],
  );

const rechazo = async (promesa: Promise<unknown>): Promise<string> =>
  promesa.then(
    () => 'no se rechazó',
    (error: Error & { cause?: Error }) => (error.cause ?? error).message,
  );

beforeAll(async () => {
  await e.preparar('Cabezas base', 'duenocabezasbase');
  const permisos = ['ganaderia.lotes.ver', 'empresas.localidades.ver', 'empresas.localidades.crear'];
  const encargado = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Enc',
    apellidos: 'Cabezas',
    permisos: [...permisos, 'empresas.tipos-de-localidad.ver'],
  });
  const usuarioId = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  contexto = { empresaId: e.cuenta.empresaId, cuentaId: e.cuenta.cuentaId, usuarioId, recursosAlcanceTotal: [] };
  fincaDelEncargado = await crearLocalidadDePrueba(encargado, 'ENC-1');
  lotePropio = await e.lote({ localidadId: fincaDelEncargado });
  loteAjeno = await e.lote({ localidadId: e.otraFinca });
  await insertar(lotePropio, fincaDelEncargado, { tipo: 'alta_inicial', fecha: '2026-02-01', cabezas: 30 });
  await insertar(loteAjeno, e.otraFinca, { tipo: 'alta_inicial', fecha: '2026-02-01', cabezas: 70 });
});

describe('lotes por cabezas: la base', () => {
  it('el lote por cabezas es propio si no se dice, y su saldo es el del libro', async () => {
    const lote = (await e.propietario.get(`${LOTES}/${lotePropio}`)).cuerpo;

    expect(lote).toMatchObject({ manejo: 'por_cabezas', propiedad: 'propio', cabezas: 30 });
    expect(lote.saldos).toEqual([{ categoria: 'oveja', cabezas: 30 }]);
  });

  it('un lote de bovinos no se lleva por cabezas', async () => {
    const creado = await e.propietario.post(LOTES, e.datosDeLote({ especie: 'bovino' }));

    expect(creado.cuerpo.error.codigo).toBe('lote_invalido');
  });

  it('el disparador no deja ningún día en negativo, tampoco con una salida atrasada ni al anular', async () => {
    const lote = await e.lote();
    await insertar(lote, e.finca, { tipo: 'alta_inicial', fecha: '2026-02-01', cabezas: 10 });
    await insertar(lote, e.finca, { tipo: 'alta_inicial', fecha: '2026-02-10', cabezas: 10 });
    const salida = insertar(lote, e.finca, { tipo: 'muerte', fecha: '2026-02-05', cabezas: 15 });

    expect(await rechazo(salida)).toMatch(/quedaría negativo/);

    await insertar(lote, e.finca, { tipo: 'muerte', fecha: '2026-02-15', cabezas: 15 });
    const anular = comoPropietario(
      `update ganaderia.movimientos_de_lote set estado = 'anulado', anulado_en = now(), anulado_por = empresa_id,
         motivo_de_anulacion = 'prueba' where lote_id = $1 and fecha = '2026-02-01'`,
      [lote],
    );
    expect(await rechazo(anular)).toMatch(/quedaría negativo/);
  });

  it('la aplicación no borra ni reescribe el libro', async () => {
    const intentar = (texto: string) => enTransaccionSegura(contexto, (tx) => tx.execute(sql.raw(texto)));

    expect(await rechazo(intentar('delete from ganaderia.movimientos_de_lote'))).toMatch(/permission denied/);
    expect(await rechazo(intentar('update ganaderia.movimientos_de_lote set cabezas = 1'))).toMatch(
      /permission denied/,
    );
  });
});

describe('quien ve una sola finca', () => {
  const lector = new CabezasDeLotesDrizzle();

  it('lee el libro y las existencias de sus lotes y no los de otra finca', async () => {
    await enTransaccionSegura(contexto, async (tx) => {
      const { rows } = await tx.execute(sql`select lote_id from ganaderia.movimientos_de_lote`);
      expect(new Set(rows.map((fila) => fila.lote_id))).toEqual(new Set([lotePropio]));
      expect(await lector.existenciasEn('2026-12-01')).toEqual([
        expect.objectContaining({ loteId: lotePropio, localidadId: fincaDelEncargado, cabezas: 30 }),
      ]);
      const movimientos = await lector.movimientosEntre('2026-01-01', '2026-12-01');
      expect(movimientos.map((m) => m.loteId)).toEqual([lotePropio]);
    });
  });

  it('la función sola devuelve toda la empresa: por eso quien la llama cruza las fincas', async () => {
    await enTransaccionSegura(contexto, async (tx) => {
      const { rows } = await tx.execute(sql`select * from ganaderia.cabezas_de_lotes_en_fecha('2026-12-01')`);
      expect(rows.map((fila) => fila.lote_id)).toContain(loteAjeno);
    });
  });
});

describe('mientras no haya pantallas no se ofrece', () => {
  it('ni los permisos en los roles ni los topes en la configuración', async () => {
    const permisos = JSON.stringify((await e.propietario.get('/api/permisos')).cuerpo);
    const variables = JSON.stringify((await entorno.soporte.get('/api/configuracion')).cuerpo);

    expect(permisos).toContain('ganaderia.lotes.editar');
    expect(permisos).not.toContain('ganaderia.muertes.crear');
    expect(permisos).not.toContain('ganaderia.lotes.anular');
    expect(variables).toContain('ganaderia.especies.habilitadas');
    expect(variables).not.toContain('mortalidad_sin_causa');
  });
});
