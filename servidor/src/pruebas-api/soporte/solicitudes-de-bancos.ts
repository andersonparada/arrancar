import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaSinSaldo, restriccionDe } from './escenarios-de-apertura.js';
import { conceptoGeneral } from './escenarios-de-bancos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';

/** Lo que se prepara una vez por archivo para probar `bancos.solicitudes`: dos cuentas y, en la primera, lo que una solicitud necesita. */
export interface EscenarioDeSolicitudes {
  cuenta: CuentaDePrueba;
  otra: CuentaDePrueba;
  origenId: string;
  destinoId: string;
  chequeraId: string;
  conceptoId: string;
}

let escenario: EscenarioDeSolicitudes;
let numero = 0;

/** Crea las dos cuentas con Bancos y la cuenta, la chequera y el concepto de la primera. */
export async function prepararSolicitudes(
  entorno: Parameters<typeof darDeAltaCuenta>[0],
  sufijo: string,
): Promise<EscenarioDeSolicitudes> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: `Tablas ${sufijo}`,
    usuario: `propietariotablas${sufijo}`,
    modulos: ['bancos'],
  });
  const otra = await darDeAltaCuenta(entorno, {
    nombre: `Otra ${sufijo}`,
    usuario: `propietariootra${sufijo}`,
    modulos: ['bancos'],
  });
  const origenId = await crearCuentaSinSaldo(cuenta.propietario);
  const destinoId = await crearCuentaSinSaldo(cuenta.propietario);
  const conceptoId = await conceptoGeneral(cuenta.propietario);
  const [chequera] = await comoPropietario<{ id: string }>(
    `insert into bancos.chequeras (empresa_id, cuenta_bancaria_id, serie, desde, hasta, activa)
     values ($1, $2, 'AB', 1, 10, true) returning id`,
    [cuenta.empresaId, origenId],
  );
  escenario = { cuenta, otra, origenId, destinoId, chequeraId: chequera!.id, conceptoId };
  return escenario;
}

export type Valores = Record<string, unknown>;

/** Un cheque válido por omisión; cada prueba cambia solo lo que quiere probar (`null` borra el dato). */
export function solicitudDeCheque(): Valores {
  numero += 1;
  return {
    empresa_id: escenario.cuenta.empresaId,
    numero,
    tipo: 'cheque',
    cuenta_bancaria_id: escenario.origenId,
    chequera_id: escenario.chequeraId,
    fecha: '2026-11-24',
    monto: '100.00',
    monto_en_quetzales: '100.00',
    beneficiario: 'Juan Pérez',
    concepto_id: escenario.conceptoId,
    aprobaciones_requeridas: 1,
    acumulado_al_solicitar: '100.00',
  };
}

export function solicitudDeTransferencia(): Valores {
  return {
    ...solicitudDeCheque(),
    tipo: 'transferencia',
    chequera_id: null,
    cuenta_destino_id: escenario.destinoId,
    beneficiario: null,
    concepto_id: null,
  };
}

export async function insertar(valores: Valores): Promise<string> {
  const columnas = Object.keys(valores);
  const huecos = columnas.map((_, i) => `$${i + 1}`).join(', ');
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into bancos.solicitudes (${columnas.join(', ')}) values (${huecos}) returning id`,
    Object.values(valores),
  );
  return fila!.id;
}

export const restriccionAlInsertar = async (valores: Valores): Promise<string | null> => {
  const columnas = Object.keys(valores);
  return restriccionDe(
    `insert into bancos.solicitudes (${columnas.join(', ')}) values (${columnas.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(valores),
  );
};

export async function movimientoCreado(tipo = 'cheque'): Promise<string> {
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into bancos.movimientos (empresa_id, cuenta_bancaria_id, tipo, fecha, monto, concepto_id)
     values ($1, $2, $3, '2026-11-24', 10, $4) returning id`,
    [escenario.cuenta.empresaId, escenario.origenId, tipo, escenario.conceptoId],
  );
  return fila!.id;
}
