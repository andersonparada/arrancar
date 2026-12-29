import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { HOY, consultar } from './escenario-de-documentos.js';
import { deMes } from './escenario-de-cierre-mensual.js';
import type { CuentaDePrueba } from './escenarios.js';

/** Crea una cuenta de detalle de balance (o de resultados) por la API y devuelve su id. */
export async function crearCuentaDeDetalle(
  cliente: ClienteApi,
  por: {
    codigo: string;
    nombre: string;
    resultados?: boolean;
    naturaleza?: 'deudora' | 'acreedora';
    /** Para los roles que solo admiten ciertos rubros; sin él, el de efectivo o el de gastos. */
    rubro?: 'otros_activos' | 'capital' | 'resultados_acumulados';
  },
): Promise<string> {
  const resultados = por.resultados ?? false;
  const respuesta = await cliente.post('/api/contabilidad/cuentas', {
    codigo: por.codigo,
    nombre: por.nombre,
    esDeDetalle: true,
    naturaleza: por.naturaleza ?? 'deudora',
    tipo: resultados ? 'resultados' : 'balance',
    rubro: por.rubro ?? (resultados ? 'gastos_de_administracion' : 'efectivo'),
    claseDeFlujo: resultados || por.rubro ? 'operacion' : 'efectivo',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Debe menos Haber de las partidas contabilizadas de la cuenta, en centavos. */
export async function saldoDeLaCuenta(cuentaId: string): Promise<number> {
  const [fila] = await consultar<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada'`,
    [cuentaId],
  );
  return Number(fila!.saldo);
}

/** Cuántas partidas vigentes (no anuladas) tiene el origen. */
export async function partidasDelOrigen(modulo: string, documentoId: string): Promise<number> {
  const [fila] = await consultar<{ total: string }>(
    `select count(*)::text as total from contabilidad.partidas
      where origen_modulo = $1 and origen_documento_id = $2 and estado = 'contabilizada'`,
    [modulo, documentoId],
  );
  return Number(fila!.total);
}

/** Los hallazgos de la revisión del mes de hoy cuyo texto menciona la cuenta (su código y nombre, p. ej. «1.5 Caja chica»). */
export async function hallazgosDeLaCuenta(cliente: ClienteApi, cuenta: string): Promise<string[]> {
  const respuesta = await cliente.post(`${deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)))}/revision`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo.hallazgos as { codigo: string; mensaje: string }[])
    .filter(({ codigo, mensaje }) => codigo === 'cuadratura_con_diferencia' && mensaje.includes(cuenta))
    .map(({ mensaje }) => mensaje);
}

/** Fija la fecha de inicio de la empresa (la carga inicial), que la contabilidad «desde la carga» exige. */
export async function fijarElInicioDeLaEmpresa(cuenta: CuentaDePrueba, fecha: string): Promise<void> {
  const respuesta = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: fecha,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/**
 * Deja la apertura como ya armada, sin contabilizar nada: lo que se registra después lleva su partida con la fecha de
 * inicio («registrada tarde»). Con `false`, la vuelve a dejar sin armar.
 */
export async function darPorArmadaLaApertura(cuenta: CuentaDePrueba, armada = true): Promise<void> {
  await comoPropietario(
    `update contabilidad.inicios set iniciada_en = $2::timestamptz,
            modulos_de_la_apertura = '{activos-fijos,bancos,caja-chica,cuentas-por-liquidar,cuentas-por-pagar,cultivos,inventarios}'::text[],
            iniciada_por = case when $2::timestamptz is not null then (select id from core.usuarios where usuario = $3) end
      where empresa_id = $1`,
    [cuenta.empresaId, armada ? new Date() : null, cuenta.usuario],
  );
}

/** Enlaza el rol «Otros ingresos» a una cuenta de ingreso nueva (con su cuenta de mayor 9): lo que pide recibir subproductos como otros ingresos. */
export async function enlazarOtrosIngresos(cliente: ClienteApi): Promise<void> {
  const mayor = await cliente.post('/api/contabilidad/cuentas', {
    ...{ codigo: '9', nombre: 'Ingresos', esDeDetalle: false, naturaleza: 'acreedora', tipo: 'resultados' },
  });
  expect(mayor.estado, JSON.stringify(mayor.cuerpo)).toBe(201);
  const cuentaId = await crearCuentaDeDetalle(cliente, {
    ...{ codigo: '9.1', nombre: 'Otros ingresos', resultados: true, naturaleza: 'acreedora' },
  });
  const enlace = await cliente.put('/api/contabilidad/enlaces/otros_ingresos', { llave: null, cuentaId });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
}

/**
 * La cuenta de donde salen los costos de activos sin factura en el libro (CT-ORI-g): la crea y la enlaza para la
 * procedencia «compra o servicio sin factura». Devuelve su id.
 */
export async function enlazarCostosManuales(cliente: ClienteApi, codigo = '1.9'): Promise<string> {
  const cuentaId = await crearCuentaDeDetalle(cliente, {
    codigo,
    nombre: 'Compras sin factura por pagar',
    rubro: 'otros_activos',
  });
  const enlace = await cliente.put('/api/contabilidad/enlaces/costos_manuales_de_activos', {
    llave: 'compra_sin_factura',
    cuentaId,
  });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  return cuentaId;
}

/**
 * Lo que necesita el Libro de compras para asentar sus documentos (proveedores, IVA y gasto): sin ello, la salida que
 * depende de la partida de una compra o nota espera (CT-ORI-g). Las cuentas cuelgan de un mayor propio, el `3`.
 */
export async function enlazarLoDelLibro(cliente: ClienteApi): Promise<void> {
  const mayor = { codigo: '3', nombre: 'Cuentas del libro', tipo: 'balance', esDeDetalle: false };
  const creado = await cliente.post('/api/contabilidad/cuentas', { ...mayor, naturaleza: 'deudora' });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const enlazar = async (rol: string, codigo: string, nombre: string) => {
    const cuentaId = await crearCuentaDeDetalle(cliente, { codigo, nombre });
    const enlace = await cliente.put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  };
  await enlazar('proveedores', '3.1', 'Proveedores del libro');
  await enlazar('iva_credito_fiscal', '3.2', 'IVA por acreditar');
  await enlazar('gasto_por_concepto', '3.3', 'Gasto por concepto del libro');
}

/** El último día de cada mes desde el de `desde` hasta el anterior a hoy, y hoy. */
function cortesDesde(desde: string): string[] {
  const cortes: string[] = [];
  const [anio, mes] = [Number(desde.slice(0, 4)), Number(desde.slice(5, 7))];
  for (let siguiente = mes; ; siguiente += 1) {
    const fin = new Date(Date.UTC(anio, siguiente, 0)).toISOString().slice(0, 10);
    if (fin >= HOY) return [...cortes, HOY];
    cortes.push(fin);
  }
}

/** Las diferencias de la cuadratura de cada mes desde `desde`: la fecha de corte, la cuenta y por cuánto. */
export async function diferenciasDeCadaMes(cliente: ClienteApi, desde: string): Promise<string[]> {
  const encontradas: string[] = [];
  for (const corte of cortesDesde(desde)) {
    const respuesta = await cliente.get(`/api/contabilidad/reportes/cuadraturas?corte=${corte}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    for (const { cuenta, diferencia } of respuesta.cuerpo.diferencias)
      encontradas.push(`${corte} ${cuenta}: ${diferencia}`);
  }
  return encontradas;
}
