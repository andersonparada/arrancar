/** CXC-8: el régimen de ISR que se guarda y se muestra, y los avisos y eventos de un cargo de control. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { documentoDeVentaDePrueba, registrarCliente, RUTA_DOCUMENTOS_DE_VENTA } from './soporte/escenario-de-ventas.js';
import { fijarTopeDeCobroDirecto, P, prepararVentas, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const CASTIGOS = `${RUTA}/castigos`;
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'castigoregimen');
});

const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

const solicitud = (cargoId: string) => ({
  ...{ cargoId, monto: '10.00', causa: 'gestion_agotada' },
  ...{ motivo: 'No contesta', respaldo: 'Tres cartas' },
});

/** La factura se emite en régimen general; el del castigo es el que tiene la empresa al castigar. */
async function castigarUnaCon(columnas: string) {
  await fiscal(GENERAL);
  const { id } = await e.facturar('1120.00');
  await fiscal(columnas);
  return ok(await e.propietario.post(CASTIGOS, solicitud(id)), 201);
}

const fiscal = (columnas: string) =>
  comoPropietario(`update libro_de_compras.datos_fiscales_de_empresa set ${columnas} where empresa_id = $1`, [
    e.escenario.cuenta.empresaId,
  ]);

const GENERAL = "regimen_iva = 'general', regimen_isr = 'utilidades'";
const DEDUCIBLE = /Puede ser deducible del ISR/;
const SIN_EFECTO = /No tiene efecto en el ISR en su régimen/;

describe('régimen de ISR del castigo', () => {
  it.each([
    ['utilidades', GENERAL, DEDUCIBLE],
    ['opcional_simplificado', "regimen_isr = 'opcional_simplificado'", SIN_EFECTO],
    ['exento', "regimen_isr = 'exento'", SIN_EFECTO],
    ['no_aplica', "regimen_iva = 'pequeno_contribuyente', regimen_isr = null", SIN_EFECTO],
  ])('%s se guarda y avisa lo suyo', async (regimen, columnas, aviso) => {
    const castigo = await castigarUnaCon(columnas);

    expect(castigo.regimenIsr).toBe(regimen);
    expect(castigo.avisos[1]).toMatch(aviso);
  });

  it('sin datos se guarda `sin_datos`; registrados después, manda el de la fecha y lo guardado no cambia', async () => {
    await fiscal(GENERAL);
    const { id: cargoId } = await e.facturar('1120.00');
    await comoPropietario('delete from libro_de_compras.datos_fiscales_de_empresa where empresa_id = $1', [
      e.escenario.cuenta.empresaId,
    ]);
    const sinDatos = ok(await e.propietario.post(CASTIGOS, solicitud(cargoId)), 201);
    expect(sinDatos.regimenIsr).toBe('sin_datos');
    expect(sinDatos.avisos[1]).toMatch(/No está registrado el régimen de ISR.*Datos fiscales del libro de compras/);

    await configurarEmpresa(e.escenario.cuenta);

    const despues = ok(await e.propietario.get(`${CASTIGOS}/${sinDatos.id}`));
    expect(despues.regimenIsr).toBe('utilidades');
    expect(despues.avisos[1]).toMatch(DEDUCIBLE);
    const reporte = ok(await e.propietario.get(`${RUTA}/reportes/castigos?desde=${HOY}&hasta=${HOY}`));
    const fila = reporte.filas.find((f: { numero: string }) => f.numero === sinDatos.numero);
    expect(fila.regimenIsr).toBe('utilidades');
    const [guardado] = await comoPropietario<{ regimen: string }>(
      'select regimen_isr_de_la_empresa as regimen from cuentas_por_cobrar.castigos where id = $1',
      [sinDatos.id],
    );
    expect(guardado!.regimen).toBe('sin_datos');
  });
});

const haceDias = (dias: number): string =>
  new Date(Date.parse(`${HOY}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

describe('castigar después de anular un cobro', () => {
  it('con fecha anterior a la anulación se rechaza y el mismo día se acepta', async () => {
    const documento = documentoDeVentaDePrueba(e.escenario, {
      ...{ serie: 'CA', numero: '1', fechaEmision: haceDias(10) },
    });
    const libro = ok(await e.propietario.post(RUTA_DOCUMENTOS_DE_VENTA, documento), 201).documento.id as string;
    const [cargo] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.documentos where documento_id = $1',
      [libro],
    );
    const saldo = (await e.documento(cargo!.id)).saldo as string;
    const cobro = ok(
      await e.cobrar({
        ...{ forma: 'deposito', medio: 'transferencia', monto: saldo, fecha: haceDias(5) },
        ...{ cuentaBancariaId: e.cuentaBancariaId, aplicaciones: [{ cargoId: cargo!.id, monto: saldo }] },
      }),
      201,
    );
    ok(await e.propietario.post(`${RUTA}/cobros/${cobro.id}/anular`, { motivo: 'Error' }));
    const castigo = (fecha: string) => ({ ...solicitud(cargo!.id), monto: saldo, fecha });

    const rechazado = await e.propietario.post(CASTIGOS, castigo(haceDias(3)));

    expect(rechazado.cuerpo.error.mensaje).toMatch(/se reabrió el/);
    ok(await e.propietario.post(CASTIGOS, castigo(HOY)), 201);
  });
});

describe('cargo de control', () => {
  const eventos: { nombre: string; clase: string }[] = [];
  for (const nombre of [
    'cuentas-por-cobrar.castigo_registrado',
    'cuentas-por-cobrar.recuperacion_registrada',
  ] as const) {
    busEventos.suscribir(nombre, (datos) => void eventos.push({ nombre, clase: datos.claseDelCargo }));
  }

  it('castiga y recupera con el aviso de la empresa inscrita o no, y el evento dice que es de control', async () => {
    const v = await prepararVentas(entorno, 'CastigoDeControl');
    await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set caja = false where empresa_id = $1', [
      v.cuenta.empresaId,
    ]);
    await fijarTopeDeCobroDirecto(entorno, v.cuenta.empresaId, 1000);
    const { clienteId } = await registrarCliente(v.cuenta, 'Cliente de control');
    ok(await v.cuenta.propietario.post(VENTAS, ventaDe(v, { cajaId: v.cajaDirectaId, clienteId })), 201);
    const [venta] = await comoPropietario<{ id: string }>(
      `select id from ${P.replaceAll('-', '_')}.ventas where empresa_id = $1`,
      [v.cuenta.empresaId],
    );
    const cargoId = randomUUID();
    await comoPropietario(
      `insert into cuentas_por_cobrar.documentos
         (id, empresa_id, cuenta_id, origen, venta_id, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total)
       values ($1, $2, $3, 'venta_de_control', $4, 'cargo', 'comprobante_interno', $5, 'CV-77', $6, $6, 50)`,
      [cargoId, v.cuenta.empresaId, v.cuenta.cuentaId, venta!.id, clienteId, HOY],
    );

    const castigo = ok(await v.cuenta.propietario.post(CASTIGOS, solicitud(cargoId)), 201);
    const recuperado = ok(
      await v.cuenta.propietario.post(`${CASTIGOS}/${castigo.id}/recuperaciones`, { monto: '5.00', motivo: 'Pagó' }),
      201,
    );

    expect(castigo.clase).toBe('control');
    expect(recuperado.avisos[0]).toBe(castigo.avisos[0]);
    expect(eventos.slice(-2).map(({ clase }) => clase)).toEqual(['control', 'control']);
    await comoPropietario('delete from libro_de_compras.datos_fiscales_de_empresa where empresa_id = $1', [
      v.cuenta.empresaId,
    ]);
    await comoPropietario('update core.empresas set nit = null where id = $1', [v.cuenta.empresaId]);
    const sinInscribir = ok(await v.cuenta.propietario.get(`${CASTIGOS}/${castigo.id}`));
    expect(sinInscribir.avisos[0]).toBe('Solo control.');
    expect(castigo.avisos[0]).toMatch(/Solo control|documentada y declarada/);
  });
});
