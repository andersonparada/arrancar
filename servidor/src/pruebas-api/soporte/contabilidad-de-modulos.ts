import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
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
    rubro?: 'otros_activos';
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
  const respuesta = await cliente.get(`${deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)))}/revision`);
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
