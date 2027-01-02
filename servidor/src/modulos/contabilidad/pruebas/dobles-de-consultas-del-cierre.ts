import type { Conciliatoria } from '../dominio/cierre/conciliatorias.js';
import type { LineasSinTerceroDeCuenta } from '../aplicacion/puertos/puertos-de-cierre.js';
import type { CorregidoDespues } from '../dominio/cierre/lo-corregido-despues.js';
import type { ConsultasDelCierre, CuentaSinEnlace, ResumenDelMes } from '../aplicacion/puertos/puertos-de-cierre.js';
import { type ClaveDePeriodo } from '../dominio/periodo.js';

/** Lo que la prueba dice que encontraron las consultas de la revisión; todo en cero por omisión. */
export class ConsultasDelCierreFijas implements ConsultasDelCierre {
  resumen: ResumenDelMes = { partidas: 3, debeCentavos: 30000, haberCentavos: 30000 };
  mayor = new Map<string, number>();
  hechosSinResolverEnElMes = 0;
  sinHecho = 0;
  conError = { hastaElMes: 0, posteriores: 0 };
  sinContabilizar = 0;
  tardios = 0;
  reversas = 0;
  manuales = 0;

  resultados = { hayVentasOGastos: false, hayResultadoDelEjercicio: false };

  async resultadosDeLaApertura() {
    return this.resultados;
  }

  async resumenDelMes(): Promise<ResumenDelMes> {
    return this.resumen;
  }

  async mayorAlCierre(_clave: ClaveDePeriodo, cuentaIds: readonly string[]): Promise<Map<string, number>> {
    return new Map(cuentaIds.map((id) => [id, this.mayor.get(id) ?? 0]));
  }

  async hechosSinResolver(): Promise<number> {
    return this.hechosSinResolverEnElMes;
  }

  async hechosConError(): Promise<{ hastaElMes: number; posteriores: number }> {
    return this.conError;
  }

  async eventosSinHecho(): Promise<number> {
    return this.sinHecho;
  }

  saldosDeBodega = 0;

  async saldosDeBodegaAntesDe(): Promise<number> {
    return this.saldosDeBodega;
  }

  async partidasSinContabilizar(): Promise<number> {
    return this.sinContabilizar;
  }

  async registrosTardios(): Promise<number> {
    return this.tardios;
  }

  notasAntiguas = 0;

  async hechosConAviso(): Promise<number> {
    return this.notasAntiguas;
  }

  /** Las cuentas sin enlace donde quedó algo de un rol. */
  viejas: CuentaSinEnlace[] = [];

  async cuentasSinEnlaceConRol(): Promise<CuentaSinEnlace[]> {
    return this.viejas;
  }

  async reversasEnCuentas(): Promise<number> {
    return this.reversas;
  }

  async manualesEnCuentasDeControl(): Promise<number> {
    return this.manuales;
  }

  sinTercero: LineasSinTerceroDeCuenta[] = [];
  lineasSinTercero = async () => this.sinTercero;

  produccion = { manoDeObra: { pasado: 0, gastado: 0 }, gastosIndirectos: { pasado: 0, gastado: 0 } };
  costosDeProduccion = async () => this.produccion;
  variacionDeProduccion = 0;
  saldoDeLaVariacionDeProduccion = async () => this.variacionDeProduccion;

  corregidos: CorregidoDespues[] = [];

  async corregidoDespuesDe(): Promise<CorregidoDespues[]> {
    return this.corregidos;
  }

  conciliatorias: Conciliatoria[] = [];

  async conciliatoriasAlCorte(): Promise<Conciliatoria[]> {
    return this.conciliatorias;
  }
}
