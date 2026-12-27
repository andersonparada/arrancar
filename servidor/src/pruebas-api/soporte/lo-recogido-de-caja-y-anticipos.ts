/**
 * La empresa opera desde agosto de 2026 y su contabilidad empieza en septiembre (CT-ORI-r2a): lo entregado en agosto
 * entra en la apertura, y anularlo en octubre pide la partida contraria.
 */
import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaDeDetalle, diferenciasDeCadaMes, saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import type { EscenarioDeDocumentos } from './escenario-de-documentos.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './escenario-de-hechos-api.js';
import { conceptoGeneral } from './escenarios-de-bancos.js';
import { enElInstante } from './reloj.js';

export const EMPRESA_DESDE = '2026-08-01';
export const INICIO_EN_SEPTIEMBRE = '2026-09-01';
export const FIN_DE_SEPTIEMBRE = '2026-09-30';

export const enAgosto = <T>(hacer: () => Promise<T>): Promise<T> => enElInstante('2026-08-10T18:00:00Z', hacer);
export const enOctubre = <T>(hacer: () => Promise<T>): Promise<T> => enElInstante('2026-10-05T18:00:00Z', hacer);

export const exigir = (respuesta: { estado: number; cuerpo: any }): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

type Rol = 'banco' | 'modulo' | 'transitoria';
export type Saldos = Record<Rol, number>;

/** La contabilidad de una empresa de estas pruebas: sus cuentas, la apertura y cuánto se movió cada cuenta. */
export class LibrosDeLoRecogido {
  private constructor(
    private readonly propietario: ClienteApi,
    private readonly empresaId: string,
    private readonly cuentas: Record<Rol, string>,
  ) {}

  /**
   * Cierra la carga, inicia la contabilidad en septiembre con sus enlaces y arma la apertura. Con `caso`
   * `desde_la_carga`, la empresa empieza el mismo día.
   */
  static async iniciar(
    libro: EscenarioDeDocumentos,
    {
      cuentaBancariaId,
      rolDelModulo,
      caso = 'posterior',
    }: { cuentaBancariaId: string; rolDelModulo: string; caso?: 'posterior' | 'desde_la_carga' },
  ): Promise<LibrosDeLoRecogido> {
    const { propietario, empresaId } = libro.cuenta;
    exigir(await propietario.post(`/api/empresas/${empresaId}/carga-inicial/cerrar`, { motivo: 'Lista' }));
    await iniciarContabilidad(libro, INICIO_EN_SEPTIEMBRE, caso);
    const enlazar = async (rol: string, codigo: string, llave: string | null = null) => {
      const cuentaId = await crearCuentaDeDetalle(propietario, { codigo, nombre: `Cuenta de ${rol}` });
      await enlazarRol(libro, { rol, llave, cuentaId });
      return cuentaId;
    };
    const banco = await enlazar('cuenta_bancaria', '1.4', cuentaBancariaId);
    const modulo = await enlazar(rolDelModulo, '1.5');
    await enlazar('documentos_por_asignar', '1.6');
    // Lo registrado tarde lleva su partida al reprocesar: su gasto y el faltante necesitan cuenta.
    for (const [rol, codigo] of [
      ['gasto_por_concepto', '2.8'],
      ['perdidas_no_deducibles', '2.9'],
    ] as const) {
      const cuentaId = await crearCuentaDeDetalle(propietario, { codigo, nombre: rol, resultados: true });
      await enlazarRol(libro, { rol, llave: null, cuentaId });
    }
    await enlazar('puente_de_apertura', '1.7');
    const transitoria = await enlazar('apertura_por_regularizar', '1.8');
    // El depósito con que la prueba da fondos al banco es posterior al inicio: sin su enlace descuadraría el banco.
    await enlazar('concepto_bancario', '1.9', await conceptoGeneral(propietario));
    const libros = new LibrosDeLoRecogido(propietario, empresaId, { banco, modulo, transitoria });
    exigir(await propietario.post('/api/contabilidad/inicio/aperturas', {}));
    await libros.reprocesar();
    return libros;
  }

  async reprocesar(): Promise<void> {
    exigir(await this.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
  }

  /** Los hechos que no quedaron asentados: una prueba que los tenga no está midiendo lo que dice. */
  sinAsentar(): Promise<unknown[]> {
    return comoPropietario(
      `select nombre, estado, error_codigo from contabilidad.hechos
        where empresa_id = $1 and estado in ('pendiente', 'con_error')`,
      [this.empresaId],
    );
  }

  async armarOtraVez(): Promise<void> {
    const carga = `/api/empresas/${this.empresaId}/carga-inicial`;
    exigir(await this.propietario.post(`${carga}/reabrir`, { motivo: 'Corregir' }));
    exigir(await this.propietario.post(`${carga}/cerrar`, { motivo: 'Lista otra vez' }));
    await this.reprocesar();
  }

  diferencias(): Promise<string[]> {
    return diferenciasDeCadaMes(this.propietario, INICIO_EN_SEPTIEMBRE);
  }

  async saldos(): Promise<Saldos> {
    const { banco, modulo, transitoria } = this.cuentas;
    return {
      banco: await saldoDeLaCuenta(banco),
      modulo: await saldoDeLaCuenta(modulo),
      transitoria: await saldoDeLaCuenta(transitoria),
    };
  }

  /** Hace algo en octubre y devuelve cuánto se movió cada cuenta (en centavos, Debe menos Haber). */
  async alAnular(anular: () => Promise<{ estado: number; cuerpo: any }>): Promise<Saldos> {
    const antes = await this.saldos();
    exigir(await enOctubre(anular));
    await this.reprocesar();
    const despues = await this.saldos();
    return {
      banco: despues.banco - antes.banco,
      modulo: despues.modulo - antes.modulo,
      transitoria: despues.transitoria - antes.transitoria,
    };
  }
}

/** Lo que se mueve al anular una entrega de dinero: vuelve al banco y sale de la cuenta del módulo, una sola vez. */
export const devueltoAlBanco = (centavos: number): Saldos => ({
  banco: centavos,
  modulo: -centavos,
  transitoria: 0,
});
