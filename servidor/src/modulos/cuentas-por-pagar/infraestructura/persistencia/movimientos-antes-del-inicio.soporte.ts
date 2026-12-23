/**
 * Datos de la prueba de `primerMovimientoAntesDe`: un cargo y una nota que son saldo inicial, otros dos del Libro de
 * compras, la contraseña de los cargos y una función por cada clase de movimiento, escrita directo en las tablas.
 */
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeNotas } from './aplicaciones-de-notas.tablas.js';
import { aplicacionesDePagos } from './aplicaciones-de-pagos.tablas.js';
import { aplicacionesDeReintegros } from './aplicaciones-de-reintegros.tablas.js';
import { contrasenaDocumentos } from './contrasena-documentos.tablas.js';
import { contrasenas } from './contrasenas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { contextoDe, crearDocumentoDeLibro, documentoValido, prepararEscenario } from './escenario.soporte.js';
import type { Escenario } from './escenario.soporte.js';
import { primerMovimientoAntesDe } from './movimientos-antes-del-inicio.sql.js';
import { borrarConciliaciones, prepararBancos } from './movimientos-de-bancos.soporte.js';
import { pagos } from './pagos.tablas.js';
import { conEquivalentesDelDocumento, conMontoEnQuetzales, conMontosConvertidos } from './quetzales.soporte.js';
import { reintegros } from './reintegros.tablas.js';
import { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';

export interface PagoDePrueba {
  forma: NonNullable<typeof pagos.$inferInsert.forma>;
  fecha: string;
  /** La fecha contable de la anulación, si se anuló. */
  anulado?: string;
  /** El día en que se registró (se entregó el cheque); por omisión, hoy. */
  entregado?: string;
  /** Si el cargo que paga es el saldo inicial (por omisión) o el del Libro de compras. */
  inicial?: boolean;
}

type Documentos = Record<'cargoInicial' | 'notaInicial' | 'cargoDelLibro' | 'notaDelLibro', string>;

let secuencia = 0;

/** Una factura del libro, o una nota de crédito de la factura que se da. */
async function crearDelLibro(contexto: ContextoEmpresa, e: Escenario, facturaId?: string) {
  const documentoId = await crearDocumentoDeLibro(contexto, e.proveedorA);
  const cambios = facturaId ? { tipo: 'nota_de_credito', documentoAfectadoId: facturaId, vencimiento: null } : {};
  const [fila] = await enTransaccionSegura(contexto, (tx) =>
    tx
      .insert(documentos)
      .values(documentoValido(e, documentoId, cambios))
      .returning(),
  );
  return fila!.id;
}

async function crearInicial(contexto: ContextoEmpresa, e: Escenario, tipo: 'factura' | 'nota_de_credito') {
  secuencia += 1;
  const [fila] = await enTransaccionSegura(contexto, (tx) =>
    tx
      .insert(documentos)
      .values(
        conEquivalentesDelDocumento({
          empresaId: e.empresaA1,
          origen: 'saldo_inicial' as const,
          serie: 'S',
          numero: `INICIAL${secuencia}`,
          tipo,
          proveedorId: e.proveedorA,
          fechaEmision: '2025-10-01',
          total: '112',
          saldoAlInicio: '112',
          retencionesPorPracticar: '0',
          vencimiento: tipo === 'factura' ? '2025-11-01' : null,
          estado: 'registrado' as const,
          registradoEn: new Date(),
          registradoPor: e.usuarioId,
        }),
      )
      .returning(),
  );
  return fila!.id;
}

async function crearContrasena(contexto: ContextoEmpresa, e: Escenario, cargos: string[]) {
  return enTransaccionSegura(contexto, async (tx) => {
    const comun = { empresaId: e.empresaA1, proveedorId: e.proveedorA };
    const [contrasena] = await tx
      .insert(contrasenas)
      .values({ ...comun, numero: 1, fecha: '2025-11-01', fechaDePago: '2025-12-01' })
      .returning();
    for (const documentoId of cargos) {
      await tx.insert(contrasenaDocumentos).values({ ...comun, contrasenaId: contrasena!.id, documentoId });
    }
    return contrasena!.id;
  });
}

/** Los datos fijos y las funciones que registran cada movimiento. */
export async function cargarDatos(usuario: string) {
  const e = await prepararEscenario(usuario);
  const contexto = contextoDe(e, e.empresaA1, e.cuentaA);
  const cargoDelLibro = await crearDelLibro(contexto, e);
  const ids: Documentos = {
    cargoInicial: await crearInicial(contexto, e, 'factura'),
    notaInicial: await crearInicial(contexto, e, 'nota_de_credito'),
    cargoDelLibro,
    notaDelLibro: await crearDelLibro(contexto, e, cargoDelLibro),
  };
  const contrasenaId = await crearContrasena(contexto, e, [ids.cargoInicial, ids.cargoDelLibro]);
  const movimiento = await prepararBancos(contexto);
  const base = { e, contexto, ids, contrasenaId, movimiento };
  return {
    ...base,
    contextoAjeno: contextoDe(e, e.empresaA2, e.cuentaA),
    pagar: (pedido: PagoDePrueba) => pagar(base, pedido),
    aplicarNota: (lado: 'cargo' | 'nota', fecha: string) => aplicarNota(base, lado, fecha),
    ajustarNota: (fecha: string, anulado?: string) =>
      ajustar(base, { documentoId: ids.notaInicial, causa: 'no_recuperable', fecha, anulado }),
    saldarDiferencia: (fecha: string, anulado?: string) =>
      ajustar(base, { documentoId: ids.cargoInicial, causa: 'diferencia_menor', fecha, anulado }),
    reintegrar: (fecha: string, anulado?: string) => reintegrar(base, fecha, anulado),
  };
}

export type DatosDeLaPrueba = Awaited<ReturnType<typeof cargarDatos>>;

interface Base {
  e: Escenario;
  contexto: ContextoEmpresa;
  ids: Documentos;
  contrasenaId: string;
  movimiento: () => Promise<string>;
}

const anulacion = (base: Base, fecha: string | undefined) =>
  fecha === undefined
    ? {}
    : {
        estado: 'anulado' as const,
        anuladoEn: new Date(`${fecha}T18:00:00Z`),
        anuladoPor: base.e.usuarioId,
        motivoDeAnulacion: 'Error',
      };

/** Lo que cada forma de pago exige llevar además de lo común. */
async function propioDeLaForma(base: Base, forma: PagoDePrueba['forma']) {
  if (forma === 'cuenta_de_apertura') return { motivo: 'Ya estaba pagado', conCargaCerrada: false };
  if (forma !== 'efectivo') return { movimientoId: await base.movimiento() };
  secuencia += 1;
  const movimientoId = await base.movimiento();
  const [retiro] = await enTransaccionSegura(base.contexto, (tx) =>
    tx
      .insert(retirosDeEfectivo)
      .values({
        empresaId: base.e.empresaA1,
        numero: secuencia,
        forma: 'cheque',
        fecha: '2025-12-01',
        monto: '100',
        movimientoId,
        custodio: 'Ana',
      })
      .returning(),
  );
  return { retiroId: retiro!.id };
}

async function pagar(base: Base, pedido: PagoDePrueba): Promise<string> {
  const { forma, fecha, anulado, entregado, inicial = true } = pedido;
  secuencia += 1;
  const comun = { empresaId: base.e.empresaA1, proveedorId: base.e.proveedorA };
  const valores = conMontoEnQuetzales({
    ...comun,
    ...(await propioDeLaForma(base, forma)),
    ...anulacion(base, anulado),
    fechaDeAnulacion: anulado ?? null,
    numero: secuencia,
    forma,
    fecha,
    monto: '1',
    ...(entregado === undefined ? {} : { creadoEn: new Date(`${entregado}T18:00:00Z`) }),
  });
  await enTransaccionSegura(base.contexto, async (tx) => {
    const [pago] = await tx.insert(pagos).values(valores).returning();
    await tx.insert(aplicacionesDePagos).values(
      conMontosConvertidos({
        ...comun,
        pagoId: pago!.id,
        contrasenaId: base.contrasenaId,
        cargoId: inicial ? base.ids.cargoInicial : base.ids.cargoDelLibro,
        monto: '1',
        vigente: anulado === undefined,
      }),
    );
  });
  return valores.movimientoId!;
}

async function aplicarNota(base: Base, lado: 'cargo' | 'nota', fecha: string): Promise<void> {
  const { ids } = base;
  await enTransaccionSegura(base.contexto, (tx) =>
    tx.insert(aplicacionesDeNotas).values(
      conMontoEnQuetzales({
        empresaId: base.e.empresaA1,
        proveedorId: base.e.proveedorA,
        cargoId: lado === 'cargo' ? ids.cargoInicial : ids.cargoDelLibro,
        notaId: lado === 'nota' ? ids.notaInicial : ids.notaDelLibro,
        monto: '1',
        forma: 'manual',
        fecha,
      }),
    ),
  );
}

async function ajustar(
  base: Base,
  pedido: { documentoId: string; causa: string; fecha: string; anulado?: string },
): Promise<void> {
  const { documentoId, causa, fecha, anulado } = pedido;
  await enTransaccionSegura(base.contexto, (tx) =>
    tx.insert(ajustesDeSaldo).values(
      conMontoEnQuetzales({
        empresaId: base.e.empresaA1,
        proveedorId: base.e.proveedorA,
        ...anulacion(base, anulado),
        documentoId,
        causa,
        fecha,
        monto: '1',
        motivo: 'Prueba',
      }),
    ),
  );
}

async function reintegrar(base: Base, fecha: string, anulado?: string): Promise<void> {
  secuencia += 1;
  const comun = { empresaId: base.e.empresaA1, proveedorId: base.e.proveedorA };
  const movimientoId = await base.movimiento();
  await enTransaccionSegura(base.contexto, async (tx) => {
    const [reintegro] = await tx
      .insert(reintegros)
      .values(
        conMontoEnQuetzales({
          ...comun,
          ...anulacion(base, anulado),
          fechaDeAnulacion: anulado ?? null,
          numero: secuencia,
          forma: 'deposito' as const,
          fecha,
          monto: '1',
          movimientoId,
        }),
      )
      .returning();
    await tx
      .insert(aplicacionesDeReintegros)
      .values({ ...comun, reintegroId: reintegro!.id, notaId: base.ids.notaInicial, monto: '1' });
  });
}

export async function primerMovimiento(
  d: Pick<Base, 'contexto'>,
  fechaDeInicio: string,
  contexto: ContextoEmpresa = d.contexto,
): Promise<string | null> {
  const { rows } = await enTransaccionSegura(contexto, (tx) => tx.execute(primerMovimientoAntesDe(fechaDeInicio)));
  return (rows[0] as { fecha: string } | undefined)?.fecha ?? null;
}

/** Deja los documentos y la contraseña, sin ningún movimiento ni conciliación. */
export async function borrarMovimientos(d: Pick<Base, 'contexto'>): Promise<void> {
  await enTransaccionSegura(d.contexto, async (tx) => {
    for (const tabla of [aplicacionesDePagos, aplicacionesDeNotas, ajustesDeSaldo, aplicacionesDeReintegros]) {
      await tx.delete(tabla);
    }
    await tx.delete(pagos);
    await tx.delete(reintegros);
  });
  await borrarConciliaciones(d.contexto);
}
