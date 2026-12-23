import { contextoEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { EmpresaDelCastigo } from '../aplicacion/puertos/puertos-de-castigos.js';
import { ConsultasParaVenderDrizzle } from './persistencia/consultas-para-vender.drizzle.js';
import { FotoFiscalDeLaEmpresaDrizzle } from './persistencia/foto-fiscal-de-la-empresa.drizzle.js';

/** El régimen de ISR del mes y la inscripción en el IVA, que se leen aunque Libro de compras esté apagado. */
export class EmpresaDelCastigoDrizzle implements EmpresaDelCastigo {
  private readonly foto = new FotoFiscalDeLaEmpresaDrizzle();
  private readonly consultas = new ConsultasParaVenderDrizzle();
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  /** Sin vigencia fiscal para el mes no se sabe; con ella y sin ISR aparte (pequeño contribuyente…), no aplica. */
  async regimenIsr(empresaId: string, fecha: string): Promise<string> {
    const { regimenIva, regimenIsr } = await this.foto.de(empresaId, fecha);
    if (regimenIva === null) return 'sin_datos';
    return regimenIsr ?? 'no_aplica';
  }

  estaInscrita(empresaId: string): Promise<boolean> {
    return this.consultas.estaInscrita(empresaId);
  }

  async libroDeComprasActivo(cuentaId: string): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('libro-de-compras');
  }
}

/**
 * El régimen que se muestra de un castigo: el copiado manda; si se castigó sin datos, el que hoy consta para la fecha
 * del castigo (lo guardado no se modifica).
 */
export function regimenQueRige(copiado: string, fechaDelCastigo: string): Promise<string> {
  if (copiado !== 'sin_datos') return Promise.resolve(copiado);
  return new EmpresaDelCastigoDrizzle().regimenIsr(contextoEnCurso().empresaId, fechaDelCastigo);
}
