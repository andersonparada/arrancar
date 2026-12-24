/**
 * CXC-5d: un cheque de Q12,000.00 para una factura de Q10,000.00, del que ya se devolvieron los Q2,000.00 que sobraban.
 * Las fechas van hacia atrás desde hoy para poder mirar los cortes.
 */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY } from './escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './escenario-de-cobros.js';
import { registrarCliente } from './escenario-de-ventas.js';

export const haceDias = (dias: number): string =>
  new Date(Date.parse(`${HOY}T12:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

type Cuerpo = Record<string, any>;

let consecutivo = 0;

/** El NIT con su dígito verificador. */
function nitDePrueba(numero: number): string {
  const digitos = String(numero);
  const suma = [...digitos].reduce((total, digito, i) => total + Number(digito) * (digitos.length + 1 - i), 0);
  const verificador = (11 - (suma % 11)) % 11;
  return `${digitos}-${verificador === 10 ? 'K' : verificador}`;
}

function exigir(respuesta: { estado: number; cuerpo: any }, estado: number): any {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
}

export class EscenarioDeDevuelto {
  private constructor(readonly e: EscenarioDeCobrosApi) {}

  static async preparar(entorno: EntornoApi, usuario: string): Promise<EscenarioDeDevuelto> {
    const e = await EscenarioDeCobrosApi.preparar(entorno, usuario);
    // Devolver y después rebotar el cheque deja la cuenta de prueba, sin saldo inicial, en negativo.
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.escenario.cuenta.empresaId });
    const sobregiro = await entorno.soporte.put('/api/configuracion/bancos.cuentas.permitir_sobregiro', {
      nivel: 'empresa',
      valor: true,
      motivo: 'Prueba',
    });
    expect(sobregiro.estado, JSON.stringify(sobregiro.cuerpo)).toBe(204);
    return new EscenarioDeDevuelto(e);
  }

  /** Un cliente nuevo, sin agente de retención, para que cada caso tenga su propia cartera. */
  async conClienteNuevo(): Promise<void> {
    consecutivo += 1;
    const { escenario } = this.e;
    const nombre = `Cliente de prueba ${consecutivo}`;
    const cliente = await registrarCliente(escenario.cuenta, nombre, {
      nit: nitDePrueba(1_000_000 + consecutivo),
      confirmarDuplicado: true,
    });
    Object.assign(escenario, cliente);
  }

  get api() {
    return this.e.propietario;
  }

  async factura(total = '10000.00') {
    return this.e.facturar(total, { fechaEmision: haceDias(30) });
  }

  /** Un cheque depositado; lo que sobra queda a favor del cliente. */
  async cheque(monto: string, aplicaciones: Array<[string, string]>, cambios: Cuerpo = {}): Promise<Cuerpo> {
    const cobro = await this.e.cobrar({
      forma: 'deposito',
      medio: 'cheque',
      monto,
      fecha: haceDias(20),
      referencia: '5521',
      cuentaBancariaId: this.e.cuentaBancariaId,
      aplicaciones: aplicaciones.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
      claseDelSaldoAFavor: 'cobro',
      ...cambios,
    });
    return exigir(cobro, 201);
  }

  devolver(cobroId: string, monto: string, fecha = haceDias(15)) {
    return this.api.post(`${RUTA}/devoluciones`, {
      clienteId: this.e.clienteId,
      fecha,
      motivo: 'Pagó de más',
      medio: 'nota_de_debito',
      cuentaBancariaId: this.e.cuentaBancariaId,
      referencia: 'ND 1',
      recibidoPor: 'Juan Quiroa',
      origenes: [{ cobroId, monto }],
    });
  }

  async devuelto(cobroId: string, monto: string, fecha?: string): Promise<Cuerpo> {
    return exigir(await this.devolver(cobroId, monto, fecha), 201);
  }

  anularDevolucion(id: string) {
    return this.api.post(`${RUTA}/devoluciones/${id}/anular`, { motivo: 'No salió' });
  }

  rechazar(cobroId: string, cuerpo: Cuerpo = {}) {
    return this.api.post(`${RUTA}/cobros/${cobroId}/rechazar`, { motivo: 'Sin fondos', ...cuerpo });
  }

  /** El ejemplo completo del diseño, ya rechazado. */
  async rechazado(fechaDelRechazo = haceDias(10)) {
    const factura = await this.factura();
    const cobro = await this.cheque('12000.00', [[factura.id, '10000.00']]);
    const devolucion = await this.devuelto(cobro.id, '2000.00');
    const rechazo = exigir(await this.rechazar(cobro.id, { fecha: fechaDelRechazo }), 200);
    return { factura, cobro, devolucion, rechazo, cargo: (await this.cargos())[0]! };
  }

  /** Los cargos por lo devuelto, con su saldo de hoy. */
  async cargos(): Promise<Cuerpo[]> {
    const lista = exigir(await this.api.get(`${RUTA}/documentos?clienteId=${this.e.clienteId}&estado=todos`), 200);
    return (lista.elementos as Cuerpo[]).filter(({ origen }) => origen === 'cheque_rechazado');
  }

  async reporte(ruta: string): Promise<Cuerpo> {
    return exigir(await this.api.get(`${RUTA}/reportes/${ruta}`), 200);
  }

  /** Lo que el cliente debe neto a una fecha, por los tres reportes al corte: tienen que decir lo mismo. */
  async deudaAl(corte: string): Promise<string> {
    const cliente = `clienteId=${this.e.clienteId}`;
    const saldos = await this.reporte(`saldos-por-cliente?corte=${corte}&${cliente}`);
    const antiguedad = await this.reporte(`antiguedad?corte=${corte}&${cliente}`);
    const estado = await this.reporte(`estado-de-cuenta?${cliente}&desde=${haceDias(60)}&hasta=${corte}`);
    expect([estado.saldoFinal, antiguedad.totales.total]).toEqual([saldos.totales.neto, saldos.totales.porCobrar]);
    return saldos.totales.neto as string;
  }

  async saldoDelCargo(id: string): Promise<string> {
    return (await this.e.documento(id)).saldo as string;
  }

  async eventos(nombre: string): Promise<Cuerpo[]> {
    const filas = await comoPropietario<{ datos: Cuerpo }>(
      `select datos from core.registro_de_eventos where nombre = $1 and datos->>'clienteId' = $2`,
      [`cuentas-por-cobrar.${nombre}`, this.e.clienteId],
    );
    return filas.map(({ datos }) => datos);
  }
}
