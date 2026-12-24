/**
 * PL-EMB-1, paso 5a: pagar y liberar lo retenido todavía no tiene ruta, así que se escribe por SQL como `arrancar_app`
 * (`docs/modulos/diseno-planilla.md` §43.16 G).
 */
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { comoUsuario, insertar, usuarios, type Sql } from './soporte/transaccion-de-embargos.js';
import { prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

export interface Linea {
  id: string;
  monto: string;
  localidad_id: string;
  grupo_de_pago_id: string;
  descuento_programado_id: string;
  beneficiario_acreditado_id: string;
}

export const quien: Record<keyof ReturnType<typeof usuarios>, string> = usuarios();

export async function prepararRetencion(entorno: EntornoApi, nombre: string) {
  const base = await prepararEmbargoRetenido(entorno, nombre);
  const [linea] = await comoPropietario<Linea>(
    `select * from planilla.lineas_de_recibo where descuento_programado_id = $1`,
    [base.embargoId],
  );
  return { ...base, linea: linea! };
}

export type Retencion = Awaited<ReturnType<typeof prepararRetencion>>;

export const como = <T>(base: EmbargoRetenido, usuarioId: string, operacion: (sql: Sql) => Promise<T>) =>
  comoUsuario({ cuenta: base.cuenta, usuarioId }, operacion);

const ubicacion = (base: Retencion) => ({
  empresa_id: base.cuenta.empresaId,
  descuento_id: base.embargoId,
  localidad_id: base.linea.localidad_id,
  grupo_de_pago_id: base.linea.grupo_de_pago_id,
});

export interface Renglon {
  monto: string;
  disputa?: string;
  autorizacionId?: string | null;
}

let numero = 0;

/** El pago con lo que dice hoy la orden; `cambios` pisa cualquier columna. */
export async function filaDelPago(base: Retencion, monto: string, cambios: Record<string, unknown> = {}) {
  const [orden] = await comoPropietario<Record<string, string | null>>(
    `select entrega_ordenada, receptor_ordenado, cuenta_de_entrega from planilla.ordenes_de_embargo
      where descuento_id = $1`,
    [base.embargoId],
  );
  return {
    ...ubicacion(base),
    anio: 2026,
    numero: ++numero,
    beneficiario_tercero_id: base.linea.beneficiario_acreditado_id,
    entrega: orden!.entrega_ordenada,
    receptor: orden!.receptor_ordenado,
    cuenta_de_entrega: orden!.cuenta_de_entrega,
    forma: 'sin_banco',
    medio_real: 'efectivo',
    pagador: 'La administración',
    fecha: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date()),
    monto,
    separacion: 'cumplida',
    coincidencias: [] as string[],
    ...cambios,
  };
}

export const filasDeRenglones = (base: Retencion, pagoId: string, renglones: readonly Renglon[]) =>
  renglones.map(({ monto, disputa = '0', autorizacionId = null }) => ({
    ...ubicacion(base),
    pago_id: pagoId,
    linea_de_recibo_id: base.linea.id,
    beneficiario_acreditado_id: base.linea.beneficiario_acreditado_id,
    autorizacion_id: autorizacionId,
    monto,
    en_disputa_al_pagar: disputa,
  }));

/** Todos los renglones en una sola instrucción, como los escribirá el caso de uso. */
export async function insertarRenglones(sql: Sql, filas: ReadonlyArray<Record<string, unknown>>): Promise<void> {
  const columnas = Object.keys(filas[0]!);
  const marcas = filas.map((_, i) => `(${columnas.map((__, j) => `$${i * columnas.length + j + 1}`).join(', ')})`);
  await sql(
    `insert into planilla.renglones_de_pago_de_retencion (${columnas.join(', ')}) values ${marcas.join(', ')}`,
    filas.flatMap((fila) => Object.values(fila)),
  );
}

export interface Pago {
  renglones?: readonly Renglon[];
  cambios?: Record<string, unknown>;
  usuarioId?: string;
}

export async function pagar(base: Retencion, { renglones, cambios, usuarioId = quien.tercera }: Pago = {}) {
  const lista = renglones ?? [{ monto: base.linea.monto }];
  const total = lista.reduce((suma, { monto }) => suma + Number(monto), 0).toFixed(2);
  const fila = await filaDelPago(base, total, cambios);
  return como(base, usuarioId, async (sql) => {
    const pago = await insertar<{ id: string }>(sql, 'pagos_de_retenciones', fila);
    await insertarRenglones(sql, filasDeRenglones(base, pago.id, lista));
    return pago.id;
  });
}

export const anularPago = (base: Retencion, pagoId: string, usuarioId = quien.tercera) =>
  como(base, usuarioId, (sql) =>
    sql(
      `update planilla.pagos_de_retenciones set estado = 'anulado', fecha_de_anulacion = fecha,
          motivo_de_anulacion = 'Se anotó por error' where id = $1 returning anulado_por`,
      [pagoId],
    ),
  );

/** Una resolución registrada por `quien.una` en la ficha del embargo. */
export const registrar = (base: Retencion, cambios: Record<string, unknown> = {}) =>
  como(base, quien.una, async (sql) => {
    const fila = await insertar<{ id: string }>(sql, 'resoluciones_de_embargos', {
      ...ubicacion(base),
      tipo: 'entrega',
      sin_numero: true,
      fecha: '2026-03-10',
      recibida_el: '2026-03-12',
      recibida_por: 'Ana Pérez, oficina',
      ...cambios,
    });
    return fila.id;
  });

export const solicitarLiberacion = (base: Retencion, resolucionId: string, monto: string) =>
  como(base, quien.una, async (sql) => {
    const fila = await insertar<{ id: string }>(sql, 'autorizaciones_de_embargos', {
      ...ubicacion(base),
      tipo: 'liberar',
      motivo: 'El juzgado manda entregarlo',
      resolucion_id: resolucionId,
      linea_de_recibo_id: base.linea.id,
      monto,
      en_disputa_medido: monto,
    });
    return fila.id;
  });

export const autorizar = (base: Retencion, id: string, { usuarioId = quien.otra, revisado = true } = {}) =>
  como(base, usuarioId, (sql) =>
    sql(
      `update planilla.autorizaciones_de_embargos set estado = 'autorizada', documento_revisado = $2
        where id = $1 returning receptor_visto`,
      [id, revisado],
    ),
  );

/** Deja la orden sin pagos, solicitudes ni resoluciones, como recién retenida. */
export async function limpiar(base: Retencion): Promise<void> {
  const tablas = [
    'renglones_de_pago_de_retencion',
    'pagos_de_retenciones',
    'autorizaciones_de_embargos',
    'ordenes_de_la_resolucion',
    'resoluciones_de_embargos',
  ];
  for (const tabla of tablas) {
    await comoPropietario(`delete from planilla.${tabla} where empresa_id = $1`, [base.cuenta.empresaId]);
  }
}
