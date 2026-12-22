/**
 * El IVA no acreditable de una línea asignada por partes (CU-CT-b): las partes vigentes suman exactamente el IVA de la
 * línea, aunque otra parte esté en una localidad que el operador no ve (`cultivos.iva_asignado_vigente`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
} from './soporte/escenario-de-asignaciones.js';
import {
  armarEscenarioDeCostoAsignado,
  iniciarContabilidadDeCostoAsignado,
  nuevoCicloDeCosto,
  type EscenarioDeCostoAsignado,
} from './soporte/escenario-de-costo-asignado.js';
import { configurarEmpresa, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { asientoDe } from './soporte/lecturas-de-costo-asignado.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCostoAsignado;
let operador: ClienteApi;
let cicloAqui = '';
let cicloAlla = '';

const propietario = () => propietarioDe(e.base);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeCostoAsignado(entorno, 'ivaporpartes');
  await iniciarContabilidadDeCostoAsignado(e, { empresa: '2025-10-01', contabilidad: '2025-11-01' });
  const otraLocalidad = await crearLocalidadDePrueba(propietario(), 'IVA-B');
  const enLaOtra = { ...e, base: { ...e.base, siembras: { ...e.base.siembras, localidadId: otraLocalidad } } };
  cicloAlla = await nuevoCicloDeCosto(enLaOtra);
  cicloAqui = await nuevoCicloDeCosto(e);
  operador = await crearUsuarioConPermisos(entorno, e.base.siembras.cuenta, {
    nombres: 'Contadora',
    apellidos: 'Deunafinca',
    permisos: [
      ...['cultivos.asignaciones.ver', 'cultivos.asignaciones.crear', 'cultivos.asignaciones.anular'],
      ...['cultivos.costos.ver', 'cultivos.ciclos.ver', 'libro-de-compras.documentos.ver'],
    ],
  });
  const usuarioId = (await operador.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [e.base.siembras.localidadId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
});

afterAll(() => vi.restoreAllMocks());

/** Una factura de Q933.33: Q100.00 de IVA que el pequeño contribuyente no acredita. */
const factura = () =>
  registrarFactura(e.base, {
    ...{ fechaEmision: '2025-11-10', fechaRecepcion: '2025-11-10' },
    lineas: [{ conceptoId: e.base.documentos.conceptoId, total: '933.33' }],
  });

async function asignar(quien: ClienteApi, datos: { lineaId: string; cicloId: string; monto: string }): Promise<string> {
  const { lineaId, cicloId, monto } = datos;
  const cuerpo = cuerpoDeAsignacion(e.base, { origen: 'linea_de_compra', origenId: lineaId, cicloId, monto });
  const creada = await quien.post(RUTA_DE_ASIGNACIONES, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

const ivaVigente = async (lineaId: string) =>
  (
    await comoPropietario<{ iva: string }>(
      `select iva_no_acreditable::text as iva from cultivos.asignaciones
        where linea_de_documento_id = $1 and estado = 'vigente' order by creado_en, id`,
      [lineaId],
    )
  ).map((fila) => fila.iva);

const enCentavos = (montos: string[]) => montos.reduce((suma, monto) => suma + Math.round(Number(monto) * 100), 0);

describe('IVA no acreditable de una línea asignada en tres partes', () => {
  it('suma el IVA de la línea, sigue cuadrando al reasignar y no cuenta lo de otra empresa', async () => {
    const { lineaId } = await factura();
    const parte = { lineaId, cicloId: cicloAqui, monto: '311.11' };
    await asignar(propietario(), { ...parte, cicloId: cicloAlla });
    expect((await operador.get(RUTA_DE_ASIGNACIONES)).cuerpo).toEqual([]);

    const segunda = await asignar(operador, parte);
    await asignar(operador, parte);

    expect(await ivaVigente(lineaId)).toEqual(['33.33', '33.33', '33.34']);
    const anulada = await operador.post(`${RUTA_DE_ASIGNACIONES}/${segunda}/anular`, { motivo: 'Otro ciclo' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    await asignar(operador, parte);
    expect(enCentavos(await ivaVigente(lineaId))).toBe(10_000);
    const [deLaEmpresa, deOtra] = await Promise.all(
      [e.base.siembras.cuenta.empresaId, crypto.randomUUID()].map((empresaId) =>
        enTransaccionQueSeDeshace({}, async (conexion) => {
          await conexion.query(`select set_config('app.empresa_id', $1, true)`, [empresaId]);
          const consulta = await conexion.query(
            'select cultivos.iva_asignado_vigente($1)::numeric(14,2)::text as iva',
            [lineaId],
          );
          return (consulta.rows[0] as { iva: string }).iva;
        }),
      ),
    );
    expect([deLaEmpresa, deOtra]).toEqual(['100.00', '0.00']);
  });

  it('el Haber de lo asignado va sin localidad', async () => {
    const { lineaId } = await factura();

    const asignacion = await asignar(propietario(), { lineaId, cicloId: cicloAqui, monto: '933.33' });

    const lineas = await comoPropietario<{ debe: string; con_localidad: boolean }>(
      `select l.debe::text as debe, l.localidad_id is not null as con_localidad
         from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
        where p.origen_documento_id = $1 and p.estado = 'contabilizada' order by l.debe desc`,
      [asignacion],
    );
    expect(lineas.map((linea) => linea.con_localidad)).toEqual([true, false, false]);
  });
});

describe('con el IVA acreditable', () => {
  beforeAll(async () => {
    e = await armarEscenarioDeCostoAsignado(entorno, 'ivaacreditable');
    await configurarEmpresa(e.base.siembras.cuenta, { regimenIva: 'general', agenteDeRetencionIva: 'ninguno' });
    await iniciarContabilidadDeCostoAsignado(e, { empresa: '2025-10-01', contabilidad: '2025-11-01' });
    const credito = await crearCuentaDeDetalle(propietario(), { codigo: '1.8', nombre: 'IVA crédito fiscal' });
    const enlace = await propietario().put('/api/contabilidad/enlaces/iva_credito_fiscal', {
      ...{ llave: null, cuentaId: credito },
    });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
    cicloAqui = await nuevoCicloDeCosto(e);
  });

  it('el monto es 0 y no hay línea de IVA', async () => {
    const { lineaId } = await factura();

    const asignacion = await asignar(propietario(), { lineaId, cicloId: cicloAqui, monto: '833.33' });

    expect(await ivaVigente(lineaId)).toEqual(['0.00']);
    expect(await asientoDe(e, asignacion)).toEqual([
      ['1.1', '833.33', '0.00'],
      ['2.1', '0.00', '833.33'],
    ]);
  });
});
