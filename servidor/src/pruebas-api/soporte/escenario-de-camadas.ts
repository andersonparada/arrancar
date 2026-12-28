import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './escenario-de-lotes-por-cabezas.js';

export const ANIMALES = '/api/ganaderia/animales';
export const CAMADAS = '/api/ganaderia/camadas';
export const DESTETES = '/api/ganaderia/camadas/destetes';
export const SERVICIOS = '/api/ganaderia/servicios';
export const PARTOS = '/api/ganaderia/partos';

/** Una cuenta que maneja bovinos y cerdos, con cerdas con arete y lotes de cerdos por cabezas. */
export class EscenarioDeCamadas extends EscenarioDeLotesPorCabezas {
  private cerdas = 0;

  constructor(entornoApi: EntornoApi) {
    super(entornoApi);
    this.api = entornoApi;
  }

  private readonly api: EntornoApi;

  override async preparar(nombre: string, usuario: string): Promise<void> {
    await super.preparar(nombre, usuario);
    const valor = ['bovino', 'porcino'];
    const clave = '/api/configuracion/ganaderia.especies.habilitadas';
    expect((await this.api.soporte.put(clave, { nivel: 'empresa', valor })).estado).toBeLessThan(300);
  }

  async cerda(cambios: Record<string, unknown> = {}): Promise<string> {
    const alta = await this.propietario.post(ANIMALES, {
      arete: `C-${++this.cerdas}`,
      especie: 'porcino',
      sexo: 'hembra',
      proposito: 'cria',
      categoria: 'primeriza',
      fechaDeNacimiento: '2025-03-01',
      fechaDeAlta: '2026-01-01',
      localidadId: this.finca,
      fierroAjeno: 'Fierro X',
      ...cambios,
    });
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    return alta.cuerpo.animal.id as string;
  }

  lechonera(cambios: Record<string, unknown> = {}): Promise<string> {
    return this.lote({ especie: 'porcino', finalidad: 'cria', ...cambios });
  }

  servicio(hembraId: string, fecha: string, cambios: Record<string, unknown> = {}) {
    const datos = { hembraId, fecha, tipo: 'monta_natural', toroExterno: 'Verraco vecino', ...cambios };
    return this.propietario.post(SERVICIOS, datos);
  }

  camada(madreId: string, loteId: string | null, cambios: Record<string, unknown> = {}) {
    return this.propietario.post(CAMADAS, {
      madreId,
      loteId,
      fecha: '2026-05-25',
      criasVivas: 12,
      criasMuertas: 1,
      criasMomificadas: 1,
      pesoTotalKg: '17.4',
      claveDeCaptura: randomUUID(),
      ...cambios,
    });
  }

  muertes(loteId: string, fecha: string, muertes = 1) {
    const datos = { fecha, categoria: 'lechon', muertes, claveDeCaptura: randomUUID() };
    return this.propietario.post(`${LOTES}/${loteId}/muertes`, datos);
  }

  async libro(loteId: string) {
    return (await this.propietario.get(`${LOTES}/${loteId}/movimientos`)).cuerpo;
  }
}

export const codigoDe = (respuesta: { cuerpo: { error?: { codigo: string } } }) => respuesta.cuerpo.error?.codigo;
