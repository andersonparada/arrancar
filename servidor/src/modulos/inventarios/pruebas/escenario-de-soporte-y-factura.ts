import { AnotarFacturaDeFaltantes } from '../aplicacion/casos-uso/soporte-y-factura/anotar-factura-de-faltantes.js';
import { CorregirSoporteDeFaltante } from '../aplicacion/casos-uso/soporte-y-factura/corregir-soporte-de-faltante.js';
import { DejarFaltanteSinSoporte } from '../aplicacion/casos-uso/soporte-y-factura/dejar-faltante-sin-soporte.js';
import { IndicarQueNoSeFactura } from '../aplicacion/casos-uso/soporte-y-factura/indicar-que-no-se-factura.js';
import { EscenarioDeAjustes } from './escenario-de-ajustes.js';

export interface LineaDestino {
  ajusteId: string;
  lineaId: string;
}

/** Los ajustes en memoria más lo que se hace después de aprobar un faltante (INV-SF). */
export class EscenarioDeSoporteYFactura extends EscenarioDeAjustes {
  /** Entran 100 unidades a ese costo total en la fecha dada. */
  entran(fecha: string, costoTotal = '200.00') {
    const causa = costoTotal === '0.00' ? ('donacion_recibida' as const) : undefined;
    return this.registrarEntrada({ fecha, ...(causa && { causa }), renglones: this.compra('100', costoTotal) });
  }

  /** Faltantes por robo de 10 unidades cada uno, aprobados; con `soporte`, cada línea lleva su número y su archivo. */
  async faltantes(datos: { cuantos?: number; fecha?: string; soporte: boolean }) {
    const { cuantos = 1, fecha = '2026-08-10', soporte } = datos;
    const lineas = Array.from({ length: cuantos }, (_, i) =>
      this.linea('-10', { causa: 'robo_o_hurto', soporteNumero: soporte ? `D-${i}` : null }),
    );
    const { id, lineas: creadas } = await this.registrarAjuste(lineas, { fecha });
    const lineaIds = creadas.map((linea) => linea.id);
    if (soporte) for (const lineaId of lineaIds) await this.subirSoporte(id, lineaId);
    await this.aprobarAjuste(id);
    this.publicador.publicados.length = 0;
    return { ajusteId: id, lineaId: lineaIds[0]!, lineaIds };
  }

  /** Un error de registro aprobado que devuelve `cantidad` de lo que faltó en esa línea. */
  async corregirFaltante(destino: LineaDestino, cantidad: string, fecha = '2026-09-05') {
    // Un error de registro solo corrige salidas de un mes ya cerrado.
    const { fecha: delFaltante } = this.ajustes.guardados.get(destino.ajusteId)!;
    this.cierres.cerrados = [`${delFaltante.slice(0, 7)}-01`];
    const movimientoDeOrigenId = this.ajustes.extras.get(destino.lineaId)!.movimientoId!;
    const linea = this.linea(cantidad, { causa: 'error_de_registro', movimientoDeOrigenId });
    const { id } = await this.registrarAjuste([linea], { fecha });
    await this.aprobarAjuste(id);
    this.publicador.publicados.length = 0;
    return id;
  }

  movimientoDe(lineaId: string): string {
    return this.ajustes.extras.get(lineaId)!.movimientoId!;
  }

  dejarSin(destino: LineaDestino, cambios: { tambienLasQueLoComparten?: boolean; verCostos?: boolean } = {}) {
    const { tambienLasQueLoComparten = false, verCostos = true } = cambios;
    const caso = new DejarFaltanteSinSoporte(this.dependenciasDeSoporteYFactura);
    const pedido = { ...destino, motivo: 'El acta no sirve', tambienLasQueLoComparten };
    return caso.ejecutar(this.aprobador, pedido, { ...this.vista, verCostos });
  }

  corregirSoporte(destino: LineaDestino, tambienLasQueLoComparten: boolean, soporteNumero = 'D-9') {
    const caso = new CorregirSoporteDeFaltante(this.dependenciasDeSoporteYFactura);
    const pedido = { ...destino, motivo: 'Otro número', soporteNumero, soporteFecha: null };
    const completo = { ...pedido, soporteArchivoId: null, tambienLasQueLoComparten };
    return caso.ejecutar(this.aprobador, completo, this.vista);
  }

  noSeFactura({ ajusteId, lineaId }: LineaDestino) {
    const caso = new IndicarQueNoSeFactura(this.dependenciasDeSoporteYFactura);
    return caso.ejecutar(this.aprobador, { ajusteId, lineas: [lineaId], motivo: 'No procede' }, this.vista);
  }

  facturar({ ajusteId, lineaId }: LineaDestino) {
    const caso = new AnotarFacturaDeFaltantes(this.dependenciasDeSoporteYFactura);
    const fel = { serieFel: 'A', numeroFel: '1', autorizacionFel: '11111111-2222-3333-4444-555555555555' };
    return caso.ejecutar(this.aprobador, { ajusteId, lineas: [lineaId], motivo: null, ...fel }, this.vista);
  }

  eventos() {
    return this.publicador.publicados.map(({ nombre, datos }) => ({ nombre, ...(datos as object) }));
  }
}
