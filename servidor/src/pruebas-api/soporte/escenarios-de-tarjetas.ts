import type { ClienteApi } from './cliente-api.js';
import { crearImagenPng } from './imagenes.js';

const RUTA_CUENTAS = '/api/bancos/cuentas-bancarias';

let consecutivo = 0;

/** Una tarjeta de crédito nueva del banco de otra cuenta de la empresa, sin límite que moleste. */
export async function crearTarjeta(usuario: ClienteApi, bancoId: string): Promise<string> {
  consecutivo += 1;
  const tarjeta = await usuario.post(RUTA_CUENTAS, {
    nombre: `Tarjeta de cortes ${consecutivo}`,
    bancoId,
    numero: `5566${consecutivo}`,
    tipo: 'tarjeta_de_credito',
    ultimos4: '9911',
    limiteDeCredito: '100000.00',
    diaDeCorte: 14,
    diasParaPagar: 20,
    observaciones: null,
    activo: true,
  });
  return tarjeta.cuerpo.id as string;
}

/** Un cargo (nota de débito) en la tarjeta; con `cuotas` queda repartido en cuotas. */
export function cargoEnTarjeta(
  usuario: ClienteApi,
  datos: { cuentaBancariaId: string; conceptoId: string; fecha: string; monto: string; cuotas?: number },
) {
  return usuario.post('/api/bancos/notas', {
    tipo: 'debito',
    referencia: null,
    beneficiario: 'Comercio de prueba',
    observaciones: null,
    ...datos,
  });
}

/** Registra el corte del estado de cuenta; la fecha límite es 20 días después salvo que se diga otra. */
export function registrarCorte(
  usuario: ClienteApi,
  datos: { cuentaBancariaId: string; fechaDeCorte: string; saldoAlCorte: string; fechaLimiteDePago?: string },
) {
  const limite = new Date(`${datos.fechaDeCorte}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + 20);
  return usuario.post('/api/bancos/cortes-de-tarjeta', {
    fechaLimiteDePago: limite.toISOString().slice(0, 10),
    pagoMinimo: null,
    pagoDeContado: null,
    observaciones: null,
    ...datos,
  });
}

/** Inicia la conciliación del corte (tarjeta). */
export function iniciarConciliacionDelCorte(usuario: ClienteApi, cuentaBancariaId: string, corteId: string) {
  return usuario.post('/api/bancos/conciliaciones', { cuentaBancariaId, corteId });
}

/** Termina la conciliación de una tarjeta (el saldo ya viene del corte) subiendo el estado de cuenta si hace falta. */
export async function terminarConciliacionDeTarjeta(usuario: ClienteApi, conciliacionId: string) {
  const ruta = `/api/bancos/conciliaciones/${conciliacionId}`;
  const terminada = await usuario.post(`${ruta}/terminar`, {});
  if (terminada.cuerpo?.error?.codigo !== 'falta_el_estado_de_cuenta') return terminada;
  const subida = await usuario.subirImagen('POST', `${ruta}/estado-de-cuenta`, await crearImagenPng());
  if (subida.estado !== 200) throw new Error(`No se pudo subir el estado de cuenta: ${subida.estado}`);
  return usuario.post(`${ruta}/terminar`, {});
}
