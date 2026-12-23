import { randomUUID } from 'node:crypto';
import pg, { DatabaseError } from 'pg';
import { configuracion } from '../../../../configuracion.js';
import { bd, type Transaccion } from '../../../core/base-datos/conexion.js';
import { migrarModulos } from '../../../core/base-datos/migrador.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas, empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { definicionesModulos } from '../../../indice.js';
import { accesosACajas } from './accesos-a-cajas.tablas.js';
import { cajas } from './cajas.tablas.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';
import { turnos } from './turnos.tablas.js';
import { ventas } from './ventas.tablas.js';

export const HOY = '2026-11-20';

/** Lo que una prueba del módulo necesita ya sembrado: una cuenta con dos empresas, usuarios, una caja con turno, etc. */
export interface Escenario {
  cuentaId: string;
  usuarioA: string;
  usuarioB: string;
  empresaId: string;
  otraEmpresaId: string;
  cajaDirectaId: string;
  cajaId: string;
  turnoId: string;
  formaId: string;
  numeracionId: string;
  medioId: string;
  clienteId: string;
  otroClienteId: string;
}

/** El error de PostgreSQL de la causa: Drizzle envuelve el original en sus propias excepciones. */
export async function errorDePostgres(operacion: Promise<unknown>): Promise<DatabaseError | undefined> {
  try {
    await operacion;
  } catch (error) {
    for (let actual = error; actual; actual = (actual as { cause?: unknown }).cause) {
      if (actual instanceof DatabaseError) return actual;
    }
  }
  return undefined;
}

/** Consulta como dueño de la base (sin RLS), para revisar lo que la aplicación no puede ver a su gusto. */
export async function comoPropietario<T extends pg.QueryResultRow>(
  sql: string,
  parametros: unknown[] = [],
): Promise<T[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    return (await conexion.query<T>(sql, parametros)).rows;
  } finally {
    await conexion.end();
  }
}

export const contextoDe = (
  escenario: Escenario,
  usuarioId: string,
  recursosAlcanceTotal: readonly string[] = [],
): ContextoEmpresa => ({
  empresaId: escenario.empresaId,
  cuentaId: escenario.cuentaId,
  usuarioId,
  recursosAlcanceTotal,
});

type Venta = typeof ventas.$inferInsert;

/** Una venta de control de contado, válida en la caja con turno del escenario; cada prueba cambia solo lo suyo. */
export function ventaDeControl(escenario: Escenario, cambios: Partial<Venta> = {}): Venta {
  return {
    empresaId: escenario.empresaId,
    claveDeIdempotencia: randomUUID(),
    hashDelContenido: 'a'.repeat(64),
    cajaId: escenario.cajaId,
    turnoId: escenario.turnoId,
    claseDeCaja: 'con_turno',
    formaId: escenario.formaId,
    clase: 'control',
    numeracionId: escenario.numeracionId,
    numero: 1,
    anioDeNumero: 0,
    numeroImpreso: 'CV-000001',
    vendidaEn: new Date(`${HOY}T15:00:00Z`),
    fecha: HOY,
    entrega: 'entregada',
    entregadaEn: new Date(`${HOY}T15:00:00Z`),
    fechaDeEntrega: HOY,
    nombreDelCliente: 'Cliente de mostrador',
    condicion: 'contado',
    subtotal: '100.00',
    total: '100.00',
    inscritaAlVender: false,
    fotoFiscal: {},
    estadoFiscal: 'no_aplica',
    vendidaPor: escenario.usuarioA,
    ...cambios,
  };
}

export const insertarVenta = (
  escenario: Escenario,
  valores: Venta,
  contexto = contextoDe(escenario, escenario.usuarioA),
) => enTransaccionSegura(contexto, (tx) => tx.insert(ventas).values(valores).returning());

async function sembrarCatalogos(escenario: Escenario): Promise<void> {
  const contexto = contextoDe(escenario, escenario.usuarioA, ['cuentas-por-cobrar.cajas']);
  await enTransaccionSegura(contexto, async (tx) => {
    const [caja] = await tx.insert(cajas).values({ empresaId: escenario.empresaId, nombre: 'Caja 1' }).returning();
    escenario.cajaId = caja!.id;
    const [turno] = await tx
      .insert(turnos)
      .values({
        empresaId: escenario.empresaId,
        cajaId: caja!.id,
        numero: 1,
        anioDeNumero: 0,
        responsableId: escenario.usuarioA,
        fechaDeOperacion: HOY,
        fondoInicial: '0',
      })
      .returning();
    escenario.turnoId = turno!.id;
    const [forma] = await tx
      .insert(formasDeVenta)
      .values({ empresaId: escenario.empresaId, nombre: 'Comprobante', plantilla: 'ticket_80' })
      .returning();
    escenario.formaId = forma!.id;
    const [numeracion] = await tx
      .insert(numeracionesDeControl)
      .values({
        empresaId: escenario.empresaId,
        nombre: 'Comprobantes',
        documento: 'venta',
        formaId: forma!.id,
        claseDeForma: 'control',
        prefijo: 'CV',
      })
      .returning();
    escenario.numeracionId = numeracion!.id;
    const [medio] = await tx
      .insert(mediosDePago)
      .values({ empresaId: escenario.empresaId, nombre: 'Efectivo', claveDeSistema: 'efectivo', esEfectivo: true })
      .returning();
    escenario.medioId = medio!.id;
    [escenario.clienteId, escenario.otroClienteId] = [
      await crearCliente(tx, escenario),
      await crearCliente(tx, escenario),
    ];
  });
}

async function crearCliente(tx: Transaccion, escenario: Escenario): Promise<string> {
  const { cuentaId } = escenario;
  const nombre = `Cliente ${randomUUID().slice(0, 8)}`;
  const [tercero] = await tx
    .insert(terceros)
    .values({ cuentaId, tipo: 'juridica', razonSocial: nombre, nombreMostrar: nombre })
    .returning();
  const [cliente] = await tx
    .insert(clientes)
    .values({ cuentaId, terceroId: tercero!.id, clase: 'directo' })
    .returning();
  return cliente!.id;
}

/**
 * Siembra una cuenta con dos empresas y dos usuarios (los dos son miembros de la primera). La empresa nace con su caja
 * directa y su fila de funciones (el disparador `preparar_empresa`). `usuarioA` crea y, por eso, tiene asignada la
 * «Caja 1»; `usuarioB` no.
 */
export async function armarEscenario(nombre: string): Promise<Escenario> {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  const [cuenta] = await bd.insert(cuentas).values({ nombre }).returning();
  const personas = await bd
    .insert(usuarios)
    .values([
      { usuario: `${nombre}a`.replaceAll(/[^a-z]/g, ''), nombres: 'Uno', hashContrasena: 'x' },
      { usuario: `${nombre}b`.replaceAll(/[^a-z]/g, ''), nombres: 'Dos', hashContrasena: 'x' },
    ])
    .returning();
  const filas = await bdPropietario
    .insert(empresas)
    .values([
      { cuentaId: cuenta!.id, nombre: `${nombre} 1` },
      { cuentaId: cuenta!.id, nombre: `${nombre} 2` },
    ])
    .returning();
  const [usuarioA, usuarioB] = personas.map((persona) => persona.id) as [string, string];
  await bdPropietario.insert(empresaUsuarios).values([
    { empresaId: filas[0]!.id, usuarioId: usuarioA },
    { empresaId: filas[0]!.id, usuarioId: usuarioB },
  ]);
  const [directa] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
    [filas[0]!.id],
  );
  const escenario = {
    cuentaId: cuenta!.id,
    usuarioA,
    usuarioB,
    empresaId: filas[0]!.id,
    otraEmpresaId: filas[1]!.id,
    cajaDirectaId: directa!.id,
  } as Escenario;
  await sembrarCatalogos(escenario);
  return escenario;
}

/** Quita lo sembrado: las cuentas se borran con sus empresas y todo lo que cuelga de ellas, y los usuarios aparte. */
export async function limpiarEscenario(escenario: Escenario): Promise<void> {
  await comoPropietario('delete from core.cuentas where id = $1', [escenario.cuentaId]);
  await comoPropietario('delete from core.usuarios where id = any($1)', [[escenario.usuarioA, escenario.usuarioB]]);
}

export const darAccesoALaCaja = (escenario: Escenario, usuarioId: string, cajaId: string) =>
  bdPropietario.insert(accesosACajas).values({ empresaId: escenario.empresaId, usuarioId, cajaId });

/** Una localidad de la empresa (las formas formales la piden), creada como dueño de la base. */
export async function crearLocalidad(escenario: Escenario): Promise<string> {
  const [tipo] = await comoPropietario<{ id: string }>(
    `insert into empresas.tipos_de_localidad (empresa_id, nombre) values ($1, 'Tienda') returning id`,
    [escenario.empresaId],
  );
  const [localidad] = await comoPropietario<{ id: string }>(
    `insert into empresas.localidades (empresa_id, tipo_id, codigo, nombre) values ($1, $2, 'L1', 'Local') returning id`,
    [escenario.empresaId, tipo!.id],
  );
  return localidad!.id;
}

let correlativoDeRetencion = 0;

/** Una retención recibida de saldo inicial: a ella apuntan las que se aplican en un cobro o en una venta. */
export async function insertarRetencionRecibida(e: Pick<Escenario, 'empresaId' | 'clienteId'>): Promise<string> {
  correlativoDeRetencion += 1;
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into libro_de_ventas.retenciones_recibidas
       (empresa_id, cuenta_id, cliente_id, regla, impuesto, origen, referencia_de_saldo_inicial, base, monto_propuesto,
        monto, monto_antes_de_notas, periodo_de_aplicacion, fecha_de_saldo_inicial)
     select e.id, e.cuenta_id, $2, 'iva_otro_agente', 'iva', 'saldo_inicial', $3, 1000, 10, 10, 10, date '2026-01-01',
       date '2026-01-01'
       from core.empresas e where e.id = $1 returning id`,
    [e.empresaId, e.clienteId, `R-${correlativoDeRetencion}`],
  );
  return fila!.id;
}
